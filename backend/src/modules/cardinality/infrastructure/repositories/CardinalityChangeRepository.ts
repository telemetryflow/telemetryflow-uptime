/**
 * Cardinality — change/audit repository (Wave 4, PostgreSQL).
 *
 * Persists audited tier-change decisions to `cardinality_changes`. All values
 * are bound as parameters (no string interpolation), and every read/write is
 * org-scoped from the resolved JWT context. JSONB cost estimates are stored as
 * `jsonb` via an explicit `::jsonb` cast on a bound string.
 */
import { Injectable, Logger } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import type {
  ICardinalityChangeRepository,
  CardinalityChangeRecord,
  CardinalityActualCost,
  RecordDecisionInput,
} from "../../domain/repositories/ICardinalityChangeRepository";
import type {
  CardinalityCostEstimate,
  CardinalityDecisionStatus,
  CardinalityTier,
} from "../../domain/repositories/ICardinalityReadRepository";

type Row = Record<string, unknown>;

const VALID_TIERS: ReadonlySet<string> = new Set(["T1", "T2", "T3", "T4", "T5"]);
const MAX_CHANGES_LIMIT = 500;

function asTierOrNull(value: unknown): CardinalityTier | null {
  const s = String(value ?? "").toUpperCase();
  return VALID_TIERS.has(s) ? (s as CardinalityTier) : null;
}

function asStatus(value: unknown): CardinalityDecisionStatus {
  const s = String(value ?? "proposed");
  const allowed: CardinalityDecisionStatus[] = [
    "proposed",
    "approved",
    "rejected",
    "applied",
    "rolled_back",
  ];
  return (allowed as string[]).includes(s)
    ? (s as CardinalityDecisionStatus)
    : "proposed";
}

function parseCost(value: unknown): CardinalityCostEstimate | null {
  if (value == null) return null;
  if (typeof value === "object") return value as CardinalityCostEstimate;
  try {
    return JSON.parse(String(value)) as CardinalityCostEstimate;
  } catch {
    return null;
  }
}

function parseActualCost(value: unknown): CardinalityActualCost | null {
  if (value == null) return null;
  if (typeof value === "object") return value as CardinalityActualCost;
  try {
    return JSON.parse(String(value)) as CardinalityActualCost;
  } catch {
    return null;
  }
}

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return String(value ?? "");
}

@Injectable()
export class CardinalityChangeRepository
  implements ICardinalityChangeRepository
{
  private readonly logger = new Logger(CardinalityChangeRepository.name);

  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  private mapRow(r: Row): CardinalityChangeRecord {
    return {
      id: String(r.id ?? ""),
      organizationId: String(r.organization_id ?? ""),
      catalogColumnId: r.catalog_column_id ? String(r.catalog_column_id) : null,
      tableName: String(r.table_name ?? ""),
      columnName: String(r.column_name ?? ""),
      beforeTier: asTierOrNull(r.before_tier),
      afterTier: asTierOrNull(r.after_tier),
      costEstimate: parseCost(r.cost_estimate),
      costActual: parseActualCost(r.cost_actual),
      status: asStatus(r.status),
      approvedBy: r.approved_by ? String(r.approved_by) : null,
      appliedAt: r.applied_at ? toIso(r.applied_at) : null,
      createdAt: toIso(r.created_at),
      updatedAt: toIso(r.updated_at),
    };
  }

  /** Resolve the catalog_column_id for an org's (table,column), if registered. */
  private async resolveColumnId(
    organizationId: string,
    tableName: string,
    columnName: string,
  ): Promise<string | null> {
    const rows = (await this.dataSource.query(
      `SELECT id FROM obs_catalog_columns
       WHERE deleted_at IS NULL AND table_name = $1 AND column_name = $2
         AND (organization_id IS NULL OR organization_id = $3)
       ORDER BY (organization_id = $3) DESC NULLS LAST
       LIMIT 1`,
      [tableName, columnName, organizationId],
    )) as Row[];
    return rows[0]?.id ? String(rows[0].id) : null;
  }

  async recordDecision(
    input: RecordDecisionInput,
  ): Promise<CardinalityChangeRecord> {
    const catalogColumnId = await this.resolveColumnId(
      input.organizationId,
      input.tableName,
      input.columnName,
    );
    const costJson = input.costEstimate
      ? JSON.stringify(input.costEstimate)
      : null;

    const rows = (await this.dataSource.query(
      `INSERT INTO cardinality_changes
         (organization_id, catalog_column_id, table_name, column_name,
          before_tier, after_tier, cost_estimate, status, approved_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)
       RETURNING id, organization_id, catalog_column_id, table_name, column_name,
                 before_tier, after_tier, cost_estimate, status, approved_by,
                 applied_at, created_at, updated_at`,
      [
        input.organizationId,
        catalogColumnId,
        input.tableName,
        input.columnName,
        input.beforeTier,
        input.afterTier,
        costJson,
        input.status,
        input.approvedBy,
      ],
    )) as Row[];

    this.logger.log(
      `Recorded cardinality decision status=${input.status} ` +
        `table=${input.tableName} column=${input.columnName} org=${input.organizationId}`,
    );
    return this.mapRow(rows[0]);
  }

  async listChanges(
    organizationId: string,
    status?: string,
    limit = 100,
    offset = 0,
  ): Promise<{ items: CardinalityChangeRecord[]; total: number }> {
    const safeLimit = Math.min(Math.max(limit, 1), MAX_CHANGES_LIMIT);
    const safeOffset = Math.max(offset, 0);
    const params: unknown[] = [organizationId];
    let where = `organization_id = $1 AND deleted_at IS NULL`;
    if (status) {
      params.push(status);
      where += ` AND status = $${params.length}`;
    }

    const countRows = (await this.dataSource.query(
      `SELECT COUNT(*)::int AS total FROM cardinality_changes WHERE ${where}`,
      params,
    )) as Row[];
    const total = Number(countRows[0]?.total ?? 0);

    const dataParams = [...params, safeLimit, safeOffset];
    const rows = (await this.dataSource.query(
      `SELECT id, organization_id, catalog_column_id, table_name, column_name,
              before_tier, after_tier, cost_estimate, cost_actual, status, approved_by,
              applied_at, created_at, updated_at
       FROM cardinality_changes
       WHERE ${where}
       ORDER BY created_at DESC
       LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams,
    )) as Row[];

    return { items: rows.map((r) => this.mapRow(r)), total };
  }

  async getApprovedChangeById(
    organizationId: string,
    changeId: string,
  ): Promise<CardinalityChangeRecord | null> {
    const rows = (await this.dataSource.query(
      `SELECT id, organization_id, catalog_column_id, table_name, column_name,
              before_tier, after_tier, cost_estimate, cost_actual, status, approved_by,
              applied_at, created_at, updated_at
       FROM cardinality_changes
       WHERE id = $1 AND organization_id = $2
         AND status = 'approved' AND applied_at IS NULL AND deleted_at IS NULL
       LIMIT 1`,
      [changeId, organizationId],
    )) as Row[];
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async markApplied(
    organizationId: string,
    changeId: string,
    costActual: CardinalityActualCost,
  ): Promise<CardinalityChangeRecord> {
    return this.updateOutcome(organizationId, changeId, "applied", costActual, true);
  }

  async markRolledBack(
    organizationId: string,
    changeId: string,
    costActual: CardinalityActualCost,
  ): Promise<CardinalityChangeRecord> {
    return this.updateOutcome(organizationId, changeId, "rolled_back", costActual, false);
  }

  /** Shared UPDATE for apply/rollback outcomes (org-scoped, parameter-bound). */
  private async updateOutcome(
    organizationId: string,
    changeId: string,
    status: "applied" | "rolled_back",
    costActual: CardinalityActualCost,
    setAppliedAt: boolean,
  ): Promise<CardinalityChangeRecord> {
    const appliedAtSql = setAppliedAt ? "NOW()" : "applied_at";
    const rows = (await this.dataSource.query(
      `UPDATE cardinality_changes
         SET status = $1,
             cost_actual = $2::jsonb,
             applied_at = ${appliedAtSql},
             updated_at = NOW()
       WHERE id = $3 AND organization_id = $4 AND deleted_at IS NULL
       RETURNING id, organization_id, catalog_column_id, table_name, column_name,
                 before_tier, after_tier, cost_estimate, cost_actual, status,
                 approved_by, applied_at, created_at, updated_at`,
      [status, JSON.stringify(costActual), changeId, organizationId],
    )) as Row[];
    if (!rows[0]) {
      throw new Error(
        `cardinality_changes row ${changeId} not found for org ${organizationId} on ${status}`,
      );
    }
    this.logger.log(
      `Cardinality change ${changeId} → ${status} (org=${organizationId})`,
    );
    return this.mapRow(rows[0]);
  }

  async getLatestDecisionMap(
    organizationId: string,
  ): Promise<Map<string, { id: string; status: CardinalityDecisionStatus }>> {
    const rows = (await this.dataSource.query(
      `SELECT DISTINCT ON (table_name, column_name)
              id, table_name, column_name, status
       FROM cardinality_changes
       WHERE organization_id = $1 AND deleted_at IS NULL
       ORDER BY table_name, column_name, created_at DESC`,
      [organizationId],
    )) as Row[];

    const map = new Map<
      string,
      { id: string; status: CardinalityDecisionStatus }
    >();
    for (const r of rows) {
      const key = `${String(r.table_name ?? "")}\u0000${String(r.column_name ?? "")}`;
      map.set(key, { id: String(r.id ?? ""), status: asStatus(r.status) });
    }
    return map;
  }
}
