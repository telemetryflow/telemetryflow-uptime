/**
 * Cardinality — budget repository (Wave 6, PostgreSQL).
 *
 * Persists org × signal cardinality budgets to `cardinality_budgets`. All values
 * bound as parameters; every read/write org-scoped from the resolved context —
 * `organizationId` NEVER accepted from the request. Upsert keys on the partial
 * unique index `(organization_id, signal_type) WHERE deleted_at IS NULL`.
 */
import { Injectable, Logger } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import type {
  ICardinalityBudgetRepository,
  CardinalityBudgetRecord,
  UpsertBudgetInput,
} from "../../domain/repositories/ICardinalityBudgetRepository";

type Row = Record<string, unknown>;

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return String(value ?? "");
}

function toNumOrNull(value: unknown): number | null {
  if (value == null) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

@Injectable()
export class CardinalityBudgetRepository
  implements ICardinalityBudgetRepository
{
  private readonly logger = new Logger(CardinalityBudgetRepository.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  private mapRow(r: Row): CardinalityBudgetRecord {
    return {
      id: String(r.id ?? ""),
      organizationId: String(r.organization_id ?? ""),
      signalType: String(r.signal_type ?? ""),
      softLimit: toNumOrNull(r.soft_limit),
      hardLimit: toNumOrNull(r.hard_limit),
      notifyThresholdPct: Number(r.notify_threshold_pct ?? 80),
      isActive: r.is_active === true,
      createdAt: toIso(r.created_at),
      updatedAt: toIso(r.updated_at),
    };
  }

  async upsert(input: UpsertBudgetInput): Promise<CardinalityBudgetRecord> {
    const rows = (await this.dataSource.query(
      `INSERT INTO cardinality_budgets
         (organization_id, signal_type, soft_limit, hard_limit, notify_threshold_pct)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (organization_id, signal_type) WHERE deleted_at IS NULL
       DO UPDATE SET soft_limit = EXCLUDED.soft_limit,
                     hard_limit = EXCLUDED.hard_limit,
                     notify_threshold_pct = EXCLUDED.notify_threshold_pct,
                     is_active = true,
                     updated_at = NOW()
       RETURNING id, organization_id, signal_type, soft_limit, hard_limit,
                 notify_threshold_pct, is_active, created_at, updated_at`,
      [
        input.organizationId,
        input.signalType,
        input.softLimit,
        input.hardLimit,
        input.notifyThresholdPct,
      ],
    )) as Row[];
    this.logger.log(
      `Upserted budget signal=${input.signalType} org=${input.organizationId} ` +
        `soft=${input.softLimit ?? "-"} hard=${input.hardLimit ?? "-"}`,
    );
    return this.mapRow(rows[0]);
  }

  async list(organizationId: string): Promise<CardinalityBudgetRecord[]> {
    const rows = (await this.dataSource.query(
      `SELECT id, organization_id, signal_type, soft_limit, hard_limit,
              notify_threshold_pct, is_active, created_at, updated_at
         FROM cardinality_budgets
        WHERE organization_id = $1 AND deleted_at IS NULL
        ORDER BY signal_type ASC`,
      [organizationId],
    )) as Row[];
    return rows.map((r) => this.mapRow(r));
  }

  async getById(
    organizationId: string,
    id: string,
  ): Promise<CardinalityBudgetRecord | null> {
    const rows = (await this.dataSource.query(
      `SELECT id, organization_id, signal_type, soft_limit, hard_limit,
              notify_threshold_pct, is_active, created_at, updated_at
         FROM cardinality_budgets
        WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL
        LIMIT 1`,
      [id, organizationId],
    )) as Row[];
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async getForSignal(
    organizationId: string,
    signalType: string,
  ): Promise<CardinalityBudgetRecord | null> {
    const rows = (await this.dataSource.query(
      `SELECT id, organization_id, signal_type, soft_limit, hard_limit,
              notify_threshold_pct, is_active, created_at, updated_at
         FROM cardinality_budgets
        WHERE organization_id = $1 AND signal_type = $2
          AND is_active = true AND deleted_at IS NULL
        LIMIT 1`,
      [organizationId, signalType],
    )) as Row[];
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async deactivate(organizationId: string, id: string): Promise<boolean> {
    const rows = (await this.dataSource.query(
      `UPDATE cardinality_budgets
          SET is_active = false, deleted_at = NOW(), updated_at = NOW()
        WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL
        RETURNING id`,
      [id, organizationId],
    )) as Row[];
    const ok = rows.length > 0;
    if (ok) {
      this.logger.log(`Budget ${id} deactivated (org=${organizationId})`);
    }
    return ok;
  }
}
