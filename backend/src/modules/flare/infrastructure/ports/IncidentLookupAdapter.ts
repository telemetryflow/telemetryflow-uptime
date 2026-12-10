import { Injectable, Logger } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { IIncidentLookupPort } from "../../domain/ports/IIncidentLookupPort";

/**
 * Resolves an incident ref to an open `irm_incidents` row WITHOUT importing the
 * IRM module (read-only, raw parameterized SQL). Org-scoped, resolved-excluding,
 * soft-delete-aware. Best-effort: any failure (e.g. the IRM table not migrated
 * in a given deployment) resolves to null so flare ingest never breaks.
 */
@Injectable()
export class IncidentLookupAdapter implements IIncidentLookupPort {
  private readonly logger = new Logger(IncidentLookupAdapter.name);

  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async findOpenIncidentId(
    organizationId: string,
    incidentRef: string,
  ): Promise<string | null> {
    const ref = incidentRef?.trim();
    if (!ref) {
      return null;
    }
    try {
      const rows: Array<{ id: string }> = await this.dataSource.query(
        `SELECT id FROM irm_incidents
         WHERE organization_id = $1
           AND status <> 'resolved'
           AND deleted_at IS NULL
           AND (id::text = $2 OR correlation_key = $2)
         ORDER BY last_seen_at DESC
         LIMIT 1`,
        [organizationId, ref],
      );
      return rows?.[0]?.id ?? null;
    } catch (error) {
      this.logger.warn(
        `incident lookup failed org=${organizationId}: ${(error as Error).message}`,
      );
      return null;
    }
  }
}
