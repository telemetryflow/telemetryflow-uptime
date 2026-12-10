/**
 * AI Observability — Agent Registry PostgreSQL repository (Wave 7).
 *
 * Raw parameterized SQL over the Wave-1 `aiobs_registered_agents` table. Every
 * statement:
 *   - binds ALL values via $-placeholders (no string concatenation → no SQLi),
 *   - is org-scoped from the resolved JWT context (never from the request body),
 *   - is soft-delete aware (`deleted_at IS NULL`).
 */
import { Injectable } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import type {
  IAiObsAgentRepository,
  RegisteredAgent,
  CreateAgentInput,
  UpdateAgentInput,
  ListAgentsFilter,
  Paginated,
} from "../../domain/repositories/IAiObsAgentRepository";

type Row = Record<string, unknown>;

const MAX_LIMIT = 500;

function clampLimit(limit: number): number {
  if (!Number.isFinite(limit) || limit <= 0) return 50;
  return Math.min(Math.floor(limit), MAX_LIMIT);
}

function clampOffset(offset: number): number {
  return Number.isFinite(offset) && offset > 0 ? Math.floor(offset) : 0;
}

@Injectable()
export class AiObsAgentPgRepository implements IAiObsAgentRepository {
  constructor(
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async list(
    organizationId: string,
    filter: ListAgentsFilter,
  ): Promise<Paginated<RegisteredAgent>> {
    const lim = clampLimit(filter.limit);
    const off = clampOffset(filter.offset);
    const params: unknown[] = [organizationId];
    let where = `organization_id = $1 AND deleted_at IS NULL`;

    if (filter.status) {
      params.push(filter.status);
      where += ` AND status = $${params.length}`;
    }
    if (filter.agentKind) {
      params.push(filter.agentKind);
      where += ` AND agent_kind = $${params.length}`;
    }
    if (filter.source) {
      params.push(filter.source);
      where += ` AND source = $${params.length}`;
    }
    if (filter.search) {
      params.push(`%${filter.search}%`);
      where += ` AND (name ILIKE $${params.length} OR slug ILIKE $${params.length} OR owner ILIKE $${params.length})`;
    }

    const dataRows: Row[] = await this.dataSource.query(
      `SELECT * FROM aiobs_registered_agents WHERE ${where}
       ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, lim, off],
    );
    const countRows: Row[] = await this.dataSource.query(
      `SELECT COUNT(*)::int AS total FROM aiobs_registered_agents WHERE ${where}`,
      params,
    );

    return {
      items: dataRows.map((r) => this.toAgent(r)),
      total: Number(countRows[0]?.total ?? 0),
    };
  }

  async getById(
    organizationId: string,
    id: string,
  ): Promise<RegisteredAgent | null> {
    const rows: Row[] = await this.dataSource.query(
      `SELECT * FROM aiobs_registered_agents
       WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL`,
      [id, organizationId],
    );
    return rows[0] ? this.toAgent(rows[0]) : null;
  }

  async create(input: CreateAgentInput): Promise<RegisteredAgent> {
    const rows: Row[] = await this.dataSource.query(
      `INSERT INTO aiobs_registered_agents
         (organization_id, workspace_id, name, slug, description,
          agent_kind, owner, source, status, metadata, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11)
       RETURNING *`,
      [
        input.organizationId,
        input.workspaceId ?? null,
        input.name,
        input.slug,
        input.description ?? null,
        input.agentKind ?? "agent",
        input.owner ?? null,
        input.source ?? "first_party",
        input.status ?? "active",
        JSON.stringify(input.metadata ?? {}),
        input.createdBy ?? null,
      ],
    );
    return this.toAgent(rows[0]);
  }

  async update(
    organizationId: string,
    id: string,
    input: UpdateAgentInput,
  ): Promise<RegisteredAgent | null> {
    const sets: string[] = [];
    const params: unknown[] = [];

    const push = (col: string, value: unknown): void => {
      params.push(value);
      sets.push(`${col} = $${params.length}`);
    };

    if (input.name !== undefined) push("name", input.name);
    if (input.description !== undefined) push("description", input.description);
    if (input.agentKind !== undefined) push("agent_kind", input.agentKind);
    if (input.owner !== undefined) push("owner", input.owner);
    if (input.source !== undefined) push("source", input.source);
    if (input.status !== undefined) push("status", input.status);
    if (input.metadata !== undefined) {
      params.push(JSON.stringify(input.metadata));
      sets.push(`metadata = $${params.length}::jsonb`);
    }

    if (sets.length === 0) {
      return this.getById(organizationId, id);
    }

    sets.push(`updated_at = NOW()`);
    params.push(id);
    const idIdx = params.length;
    params.push(organizationId);
    const orgIdx = params.length;

    const rows: Row[] = await this.dataSource.query(
      `UPDATE aiobs_registered_agents SET ${sets.join(", ")}
       WHERE id = $${idIdx} AND organization_id = $${orgIdx} AND deleted_at IS NULL
       RETURNING *`,
      params,
    );
    return rows[0] ? this.toAgent(rows[0]) : null;
  }

  async deactivate(
    organizationId: string,
    id: string,
  ): Promise<RegisteredAgent | null> {
    const rows: Row[] = await this.dataSource.query(
      `UPDATE aiobs_registered_agents
       SET status = 'inactive', updated_at = NOW()
       WHERE id = $1 AND organization_id = $2 AND deleted_at IS NULL
       RETURNING *`,
      [id, organizationId],
    );
    return rows[0] ? this.toAgent(rows[0]) : null;
  }

  private toAgent(row: Row): RegisteredAgent {
    const metadata = row.metadata;
    return {
      id: String(row.id),
      organizationId: String(row.organization_id),
      workspaceId: row.workspace_id ? String(row.workspace_id) : null,
      name: String(row.name),
      slug: String(row.slug),
      description: row.description ? String(row.description) : null,
      agentKind: String(row.agent_kind ?? "agent"),
      owner: row.owner ? String(row.owner) : null,
      source: String(row.source ?? "first_party"),
      status: String(row.status ?? "active"),
      metadata:
        metadata && typeof metadata === "object"
          ? (metadata as Record<string, unknown>)
          : {},
      createdAt: this.toIso(row.created_at),
      updatedAt: this.toIso(row.updated_at),
    };
  }

  private toIso(value: unknown): string {
    if (value instanceof Date) return value.toISOString();
    return value ? new Date(String(value)).toISOString() : "";
  }
}
