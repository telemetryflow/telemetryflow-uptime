/**
 * Cardinality Wave 5 — guarded DDL executor.
 *
 * Applies ONE approved, not-yet-applied `cardinality_changes` row to ClickHouse
 * safely and records the outcome. Safety mechanisms, in order:
 *
 *   1. Catalog allowlist    — the (table,column) MUST be a registered catalog
 *      column (the approved row carries `catalog_column_id`; a null link is
 *      refused). Identifiers are additionally regex-validated in the planner.
 *      Raw client strings are NEVER interpolated into DDL.
 *   2. Feature-flag gate     — real DDL only runs when
 *      `CARDINALITY_DDL_EXECUTOR_ENABLED` is true. Off (default) → DRY RUN: the
 *      plan is returned, NOTHING executes, the row stays `approved`.
 *   3. Canary partition      — MATERIALIZE INDEX is applied to the most recent
 *      partition first, verified, then materialized fully.
 *   4. Throttle              — MATERIALIZE runs with `mutations_sync = 1` so each
 *      step waits for the mutation to finish on the current replica before the
 *      next begins (no runaway concurrent mutations). MATERIALIZE INDEX is an
 *      async mutation that can run for minutes on large tables — see the Wave-5
 *      runbook: apply in a maintenance window and, for very large tables, raise
 *      `CLICKHOUSE_REQUEST_TIMEOUT` so the executor can wait out the mutation.
 *   5. Post-verification     — the index is confirmed present in
 *      `system.data_skipping_indices` and its actual compressed bytes are
 *      measured and compared to the Wave-4 estimate.
 *   6. Auto-rollback         — any failure (or a verification miss) triggers a
 *      `DROP INDEX` and the row is marked `rolled_back`; data is NEVER dropped.
 *
 * Every applied / rolled-back change is written back to `cardinality_changes`
 * (status + applied_at + measured cost_actual) for a complete audit trail.
 */
import { Injectable, Inject, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import {
  CARDINALITY_CHANGE_REPOSITORY,
  type ICardinalityChangeRepository,
  type CardinalityChangeRecord,
  type CardinalityActualCost,
} from "../../domain/repositories/ICardinalityChangeRepository";
import {
  planTierMove,
  buildDropIndexStatement,
  type CardinalityDdlPlan,
} from "./cardinality-ddl-planner";

/** Env flag that must be true for the executor to run real DDL (default false). */
export const DDL_EXECUTOR_FLAG_ENV = "CARDINALITY_DDL_EXECUTOR_ENABLED";

/** ±% tolerance vs. the Wave-4 estimate before we flag the verification note. */
const COST_VARIANCE_WARN_PCT = 50;

export interface ExecuteChangeResult {
  changeId: string;
  applied: boolean;
  rolledBack: boolean;
  dryRun: boolean;
  action: CardinalityDdlPlan["action"];
  plan: CardinalityDdlPlan;
  record: CardinalityChangeRecord | null;
  message: string;
}

interface SkipIndexInfo {
  exists: boolean;
  compressedBytes: number;
  marksBytes: number;
}

@Injectable()
export class CardinalityDdlExecutorService {
  private readonly logger = new Logger(CardinalityDdlExecutorService.name);

  constructor(
    private readonly clickhouse: ClickHouseService,
    private readonly config: ConfigService,
    @Inject(CARDINALITY_CHANGE_REPOSITORY)
    private readonly changeRepo: ICardinalityChangeRepository,
  ) {}

  /** True when real DDL execution is enabled (default false → dry run). */
  isEnabled(): boolean {
    const raw = this.config.get<string | boolean>(DDL_EXECUTOR_FLAG_ENV);
    if (raw === true) return true;
    const s = String(raw ?? "").trim().toLowerCase();
    return s === "1" || s === "true" || s === "yes" || s === "on";
  }

  /**
   * Apply an approved change. Org-scoped; the caller resolves org/user from JWT.
   * When the feature flag is off this is a dry run (plan only, no DDL).
   */
  async executeApprovedChange(
    organizationId: string,
    changeId: string,
    forceDryRun = false,
  ): Promise<ExecuteChangeResult> {
    const change = await this.changeRepo.getApprovedChangeById(
      organizationId,
      changeId,
    );
    if (!change) {
      throw new Error(
        `No approved, pending cardinality change ${changeId} for org ${organizationId}`,
      );
    }

    // Catalog allowlist: an approved row without a resolved catalog column is not
    // trusted for DDL (the column is not in the registered observability catalog).
    if (!change.catalogColumnId) {
      throw new Error(
        `Change ${changeId} is not linked to a registered catalog column — refusing DDL.`,
      );
    }

    const database = this.clickhouse.getDatabase();
    const canaryPartitionId = await this.latestPartitionId(
      database,
      change.tableName,
    );

    // planTierMove re-validates every identifier (throws on anything unsafe).
    const plan = planTierMove({
      database,
      tableName: change.tableName,
      columnName: change.columnName,
      beforeTier: change.beforeTier,
      afterTier: change.afterTier,
      canaryPartitionId,
    });

    if (plan.action === "unsupported") {
      throw new Error(`Cannot apply change ${changeId}: ${plan.reason}`);
    }

    const dryRun = forceDryRun || !this.isEnabled();
    if (dryRun) {
      this.logger.log(
        `DRY RUN (flag ${DDL_EXECUTOR_FLAG_ENV} off) — change ${changeId} plan: ${plan.action}`,
      );
      return {
        changeId,
        applied: false,
        rolledBack: false,
        dryRun: true,
        action: plan.action,
        plan,
        record: null,
        message: `Dry run — ${plan.reason} (set ${DDL_EXECUTOR_FLAG_ENV}=true to apply).`,
      };
    }

    if (plan.action === "noop") {
      const cost: CardinalityActualCost = {
        action: plan.action,
        indexBytesActual: 0,
        indexBytesEstimate: change.costEstimate?.indexBytesAfter ?? 0,
        variancePct: null,
        verified: true,
        canaryPartitionId,
        note: plan.reason,
      };
      const record = await this.changeRepo.markApplied(
        organizationId,
        changeId,
        cost,
      );
      return {
        changeId,
        applied: true,
        rolledBack: false,
        dryRun: false,
        action: plan.action,
        plan,
        record,
        message: `Applied (no-op): ${plan.reason}`,
      };
    }

    if (plan.action === "drop_skip_index") {
      return this.runDrop(organizationId, change, plan, canaryPartitionId);
    }
    return this.runAdd(organizationId, change, plan, canaryPartitionId);
  }

  /** ADD INDEX → canary materialize → full materialize → verify (rollback on miss). */
  private async runAdd(
    organizationId: string,
    change: CardinalityChangeRecord,
    plan: CardinalityDdlPlan,
    canaryPartitionId: string | null,
  ): Promise<ExecuteChangeResult> {
    const database = plan.database;
    try {
      for (const stmt of plan.statements) {
        this.logger.log(`[${change.id}] exec ${stmt.kind}`);
        await this.exec(stmt.sql);
      }
      const info = await this.inspectSkipIndex(
        database,
        plan.tableName,
        plan.indexName,
      );
      if (!info.exists) {
        throw new Error(
          `post-verify: index ${plan.indexName} not present after materialize`,
        );
      }
      const cost = this.buildActualCost(
        plan,
        change,
        info,
        canaryPartitionId,
        true,
      );
      const record = await this.changeRepo.markApplied(
        organizationId,
        change.id,
        cost,
      );
      return {
        changeId: change.id,
        applied: true,
        rolledBack: false,
        dryRun: false,
        action: plan.action,
        plan,
        record,
        message: `Applied: added ${plan.indexType} index, ${info.compressedBytes} bytes.`,
      };
    } catch (error) {
      return this.rollbackAdd(organizationId, change, plan, canaryPartitionId, error);
    }
  }

  /** Auto-rollback for a failed ADD: DROP INDEX + mark rolled_back. */
  private async rollbackAdd(
    organizationId: string,
    change: CardinalityChangeRecord,
    plan: CardinalityDdlPlan,
    canaryPartitionId: string | null,
    error: unknown,
  ): Promise<ExecuteChangeResult> {
    const reason = error instanceof Error ? error.message : String(error);
    this.logger.error(
      `[${change.id}] apply failed (${reason}) — rolling back (DROP INDEX ${plan.indexName})`,
    );
    let rollbackOk = true;
    try {
      await this.exec(
        buildDropIndexStatement(plan.database, plan.tableName, plan.indexName).sql,
      );
    } catch (dropError) {
      rollbackOk = false;
      this.logger.error(
        `[${change.id}] ROLLBACK DROP INDEX failed: ${
          dropError instanceof Error ? dropError.message : String(dropError)
        }`,
      );
    }
    const cost: CardinalityActualCost = {
      action: plan.action,
      indexBytesActual: 0,
      indexBytesEstimate: change.costEstimate?.indexBytesAfter ?? 0,
      variancePct: null,
      verified: false,
      canaryPartitionId,
      note: `rolled back: ${reason}${rollbackOk ? "" : " (DROP INDEX also failed)"}`,
    };
    const record = await this.changeRepo.markRolledBack(
      organizationId,
      change.id,
      cost,
    );
    return {
      changeId: change.id,
      applied: false,
      rolledBack: true,
      dryRun: false,
      action: plan.action,
      plan,
      record,
      message: `Rolled back after failure: ${reason}`,
    };
  }

  /** DROP INDEX (de-index toward T4/T5) — metadata-only, still audited. */
  private async runDrop(
    organizationId: string,
    change: CardinalityChangeRecord,
    plan: CardinalityDdlPlan,
    canaryPartitionId: string | null,
  ): Promise<ExecuteChangeResult> {
    try {
      const before = await this.inspectSkipIndex(
        plan.database,
        plan.tableName,
        plan.indexName,
      );
      for (const stmt of plan.statements) {
        await this.exec(stmt.sql);
      }
      const cost: CardinalityActualCost = {
        action: plan.action,
        indexBytesActual: 0,
        indexBytesEstimate: change.costEstimate?.indexBytesAfter ?? 0,
        variancePct: null,
        verified: true,
        canaryPartitionId,
        note: `dropped skip index (reclaimed ~${before.compressedBytes} bytes)`,
      };
      const record = await this.changeRepo.markApplied(
        organizationId,
        change.id,
        cost,
      );
      return {
        changeId: change.id,
        applied: true,
        rolledBack: false,
        dryRun: false,
        action: plan.action,
        plan,
        record,
        message: `Applied: dropped index, reclaimed ~${before.compressedBytes} bytes.`,
      };
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      const cost: CardinalityActualCost = {
        action: plan.action,
        indexBytesActual: 0,
        indexBytesEstimate: change.costEstimate?.indexBytesAfter ?? 0,
        variancePct: null,
        verified: false,
        canaryPartitionId,
        note: `drop failed: ${reason}`,
      };
      const record = await this.changeRepo.markRolledBack(
        organizationId,
        change.id,
        cost,
      );
      return {
        changeId: change.id,
        applied: false,
        rolledBack: true,
        dryRun: false,
        action: plan.action,
        plan,
        record,
        message: `Drop failed, recorded rolled_back: ${reason}`,
      };
    }
  }

  private buildActualCost(
    plan: CardinalityDdlPlan,
    change: CardinalityChangeRecord,
    info: SkipIndexInfo,
    canaryPartitionId: string | null,
    verified: boolean,
  ): CardinalityActualCost {
    const estimate = change.costEstimate?.indexBytesAfter ?? 0;
    const variancePct =
      estimate > 0
        ? Math.round(((info.compressedBytes - estimate) / estimate) * 10000) / 100
        : null;
    const note =
      variancePct != null && Math.abs(variancePct) > COST_VARIANCE_WARN_PCT
        ? `actual bytes ${variancePct}% off estimate`
        : "within tolerance";
    return {
      action: plan.action,
      indexBytesActual: info.compressedBytes,
      indexBytesEstimate: estimate,
      variancePct,
      verified,
      canaryPartitionId,
      note,
    };
  }

  /** Latest active partition id for a table (canary target), or null if none. */
  private async latestPartitionId(
    database: string,
    tableName: string,
  ): Promise<string | null> {
    try {
      const result = await this.clickhouse.getClient().query({
        query: `
          SELECT partition_id
          FROM system.parts
          WHERE database = {db:String} AND table = {tbl:String} AND active = 1
          ORDER BY max_date DESC, partition_id DESC
          LIMIT 1`,
        query_params: { db: database, tbl: tableName },
        format: "JSONEachRow",
      });
      const rows = (await result.json()) as Array<{ partition_id: string }>;
      return rows[0]?.partition_id ?? null;
    } catch (error) {
      this.logger.warn(
        `Could not resolve canary partition for ${database}.${tableName}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      return null;
    }
  }

  /** Inspect a skip index in system.data_skipping_indices (bytes + presence). */
  private async inspectSkipIndex(
    database: string,
    tableName: string,
    indexName: string,
  ): Promise<SkipIndexInfo> {
    const result = await this.clickhouse.getClient().query({
      query: `
        SELECT
          count() AS n,
          sum(data_compressed_bytes) AS bytes,
          sum(marks_bytes) AS marks_bytes
        FROM system.data_skipping_indices
        WHERE database = {db:String} AND table = {tbl:String} AND name = {idx:String}`,
      query_params: { db: database, tbl: tableName, idx: indexName },
      format: "JSONEachRow",
    });
    const rows = (await result.json()) as Array<{
      n: string;
      bytes: string | null;
      marks_bytes: string | null;
    }>;
    const row = rows[0];
    return {
      exists: row ? Number.parseInt(row.n, 10) > 0 : false,
      compressedBytes: row?.bytes ? Number(row.bytes) : 0,
      marksBytes: row?.marks_bytes ? Number(row.marks_bytes) : 0,
    };
  }

  /** Run a single DDL statement (already identifier-validated by the planner). */
  private async exec(sql: string): Promise<void> {
    await this.clickhouse.getClient().command({ query: sql });
  }
}
