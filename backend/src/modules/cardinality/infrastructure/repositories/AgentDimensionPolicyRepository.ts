/**
 * Cardinality — agent dimension policy repository (Wave 6, PostgreSQL).
 *
 * Persists versioned per-capability × org dimension policies to
 * `agent_dimension_policies`. All values are bound as parameters (no string
 * interpolation), JSONB columns are written via an explicit `::jsonb` cast on a
 * bound string, and every read/write is org-scoped from the resolved context —
 * `organizationId` is NEVER accepted from the request.
 */
import { Injectable, Logger } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import type {
  IAgentDimensionPolicyRepository,
  AgentDimensionPolicyRecord,
  CreatePolicyInput,
  DistributedPolicy,
  PolicyRolloutStatus,
} from "../../domain/repositories/IAgentDimensionPolicyRepository";
import type {
  DimensionCap,
  NormalizationRule,
} from "../../application/services/policy-validation";

type Row = Record<string, unknown>;

const VALID_STATUSES: ReadonlySet<string> = new Set([
  "pending",
  "canary",
  "active",
  "superseded",
  "rolled_back",
]);
const MAX_LIMIT = 200;

function asStatus(value: unknown): PolicyRolloutStatus {
  const s = String(value ?? "pending");
  return (VALID_STATUSES.has(s) ? s : "pending") as PolicyRolloutStatus;
}

function parseJsonArray<T>(value: unknown): T[] {
  if (value == null) return [];
  if (Array.isArray(value)) return value as T[];
  try {
    const parsed = JSON.parse(String(value));
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  return String(value ?? "");
}

@Injectable()
export class AgentDimensionPolicyRepository
  implements IAgentDimensionPolicyRepository
{
  private readonly logger = new Logger(AgentDimensionPolicyRepository.name);

  constructor(@InjectDataSource() private readonly dataSource: DataSource) {}

  private mapRow(r: Row): AgentDimensionPolicyRecord {
    return {
      id: String(r.id ?? ""),
      organizationId: String(r.organization_id ?? ""),
      collectorCapability: String(r.collector_capability ?? ""),
      allowlist: parseJsonArray<string>(r.allowlist),
      caps: parseJsonArray<DimensionCap>(r.caps),
      normalizationRules: parseJsonArray<NormalizationRule>(r.normalization_rules),
      version: Number(r.version ?? 1),
      rolloutStatus: asStatus(r.rollout_status),
      isActive: r.is_active === true,
      createdAt: toIso(r.created_at),
      updatedAt: toIso(r.updated_at),
    };
  }

  async create(input: CreatePolicyInput): Promise<AgentDimensionPolicyRecord> {
    // Next version for (org, capability) — computed server-side, never client-set.
    const verRows = (await this.dataSource.query(
      `SELECT COALESCE(MAX(version), 0) + 1 AS next_version
         FROM agent_dimension_policies
        WHERE organization_id = $1 AND collector_capability = $2`,
      [input.organizationId, input.collectorCapability],
    )) as Row[];
    const nextVersion = Number(verRows[0]?.next_version ?? 1);

    const rows = (await this.dataSource.query(
      `INSERT INTO agent_dimension_policies
         (organization_id, collector_capability, allowlist, caps,
          normalization_rules, version, rollout_status)
       VALUES ($1, $2, $3::jsonb, $4::jsonb, $5::jsonb, $6, $7)
       RETURNING id, organization_id, collector_capability, allowlist, caps,
                 normalization_rules, version, rollout_status, is_active,
                 created_at, updated_at`,
      [
        input.organizationId,
        input.collectorCapability,
        JSON.stringify(input.allowlist),
        JSON.stringify(input.caps),
        JSON.stringify(input.normalizationRules),
        nextVersion,
        input.rolloutStatus ?? "pending",
      ],
    )) as Row[];

    this.logger.log(
      `Created dimension policy capability=${input.collectorCapability} ` +
        `v${nextVersion} org=${input.organizationId}`,
    );
    return this.mapRow(rows[0]);
  }

  async list(
    organizationId: string,
    capability?: string,
    limit = 100,
    offset = 0,
  ): Promise<{ items: AgentDimensionPolicyRecord[]; total: number }> {
    const safeLimit = Math.min(Math.max(limit, 1), MAX_LIMIT);
    const safeOffset = Math.max(offset, 0);
    const params: unknown[] = [organizationId];
    let where = `organization_id = $1 AND deleted_at IS NULL`;
    if (capability) {
      params.push(capability);
      where += ` AND collector_capability = $${params.length}`;
    }

    const countRows = (await this.dataSource.query(
      `SELECT COUNT(*)::int AS total FROM agent_dimension_policies WHERE ${where}`,
      params,
    )) as Row[];
    const total = Number(countRows[0]?.total ?? 0);

    const dataParams = [...params, safeLimit, safeOffset];
    const rows = (await this.dataSource.query(
      `SELECT id, organization_id, collector_capability, allowlist, caps,
              normalization_rules, version, rollout_status, is_active,
              created_at, updated_at
         FROM agent_dimension_policies
        WHERE ${where}
        ORDER BY collector_capability ASC, version DESC
        LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
      dataParams,
    )) as Row[];

    return { items: rows.map((r) => this.mapRow(r)), total };
  }

  async getById(
    organizationId: string,
    id: string,
  ): Promise<AgentDimensionPolicyRecord | null> {
    const rows = (await this.dataSource.query(
      `SELECT id, organization_id, collector_capability, allowlist, caps,
              normalization_rules, version, rollout_status, is_active,
              created_at, updated_at
         FROM agent_dimension_policies
        WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL
        LIMIT 1`,
      [id, organizationId],
    )) as Row[];
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async setRolloutStatus(
    organizationId: string,
    id: string,
    status: PolicyRolloutStatus,
  ): Promise<AgentDimensionPolicyRecord | null> {
    // Promoting a policy to `active` supersedes any other active version for the
    // same (org, capability) — one active policy per capability at a time.
    const target = await this.getById(organizationId, id);
    if (!target) return null;

    if (status === "active") {
      await this.dataSource.query(
        `UPDATE agent_dimension_policies
            SET rollout_status = 'superseded', updated_at = NOW()
          WHERE organization_id = $1 AND collector_capability = $2
            AND id <> $3 AND rollout_status IN ('active', 'canary')
            AND deleted_at IS NULL`,
        [organizationId, target.collectorCapability, id],
      );
    }

    const rows = (await this.dataSource.query(
      `UPDATE agent_dimension_policies
          SET rollout_status = $1, updated_at = NOW()
        WHERE id = $2 AND organization_id = $3 AND deleted_at IS NULL
        RETURNING id, organization_id, collector_capability, allowlist, caps,
                  normalization_rules, version, rollout_status, is_active,
                  created_at, updated_at`,
      [status, id, organizationId],
    )) as Row[];
    if (rows[0]) {
      this.logger.log(
        `Policy ${id} rollout → ${status} (org=${organizationId})`,
      );
    }
    return rows[0] ? this.mapRow(rows[0]) : null;
  }

  async deactivate(organizationId: string, id: string): Promise<boolean> {
    const rows = (await this.dataSource.query(
      `UPDATE agent_dimension_policies
          SET is_active = false, rollout_status = 'rolled_back',
              deleted_at = NOW(), updated_at = NOW()
        WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL
        RETURNING id`,
      [id, organizationId],
    )) as Row[];
    const ok = rows.length > 0;
    if (ok) {
      this.logger.log(`Policy ${id} deactivated (org=${organizationId})`);
    }
    return ok;
  }

  async getActivePoliciesForDistribution(
    organizationId: string,
    capability?: string,
  ): Promise<DistributedPolicy[]> {
    const params: unknown[] = [organizationId];
    let where =
      `organization_id = $1 AND deleted_at IS NULL AND is_active = true ` +
      `AND rollout_status IN ('active', 'canary')`;
    if (capability) {
      params.push(capability);
      where += ` AND collector_capability = $${params.length}`;
    }

    // One row per capability — the highest active version.
    const rows = (await this.dataSource.query(
      `SELECT DISTINCT ON (collector_capability)
              collector_capability, version, rollout_status, allowlist, caps,
              normalization_rules, updated_at
         FROM agent_dimension_policies
        WHERE ${where}
        ORDER BY collector_capability, version DESC`,
      params,
    )) as Row[];

    return rows.map((r) => ({
      collectorCapability: String(r.collector_capability ?? ""),
      version: Number(r.version ?? 1),
      rolloutStatus: asStatus(r.rollout_status),
      allowlist: parseJsonArray<string>(r.allowlist),
      caps: parseJsonArray<DimensionCap>(r.caps),
      normalizationRules: parseJsonArray<NormalizationRule>(r.normalization_rules),
      updatedAt: toIso(r.updated_at),
    }));
  }
}
