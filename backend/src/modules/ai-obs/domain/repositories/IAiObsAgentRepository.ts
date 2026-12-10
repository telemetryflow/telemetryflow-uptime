/**
 * AI Observability — Agent Registry repository contract (Wave 7).
 *
 * Read/CRUD over the PostgreSQL `aiobs_registered_agents` table. Every method is
 * org-scoped from the resolved JWT context (org id is NEVER accepted from the
 * request body/query) and soft-delete aware (`deleted_at IS NULL`).
 */

export const AI_OBS_AGENT_REPOSITORY = Symbol("AI_OBS_AGENT_REPOSITORY");

export interface RegisteredAgent {
  id: string;
  organizationId: string;
  workspaceId: string | null;
  name: string;
  slug: string;
  description: string | null;
  agentKind: string;
  owner: string | null;
  source: string;
  status: string;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAgentInput {
  organizationId: string;
  workspaceId?: string | null;
  name: string;
  slug: string;
  description?: string | null;
  agentKind?: string;
  owner?: string | null;
  source?: string;
  status?: string;
  metadata?: Record<string, unknown>;
  createdBy?: string | null;
}

export interface UpdateAgentInput {
  name?: string;
  description?: string | null;
  agentKind?: string;
  owner?: string | null;
  source?: string;
  status?: string;
  metadata?: Record<string, unknown>;
}

export interface ListAgentsFilter {
  status?: string;
  agentKind?: string;
  source?: string;
  search?: string;
  limit: number;
  offset: number;
}

export interface Paginated<T> {
  items: T[];
  total: number;
}

export interface IAiObsAgentRepository {
  list(
    organizationId: string,
    filter: ListAgentsFilter,
  ): Promise<Paginated<RegisteredAgent>>;
  getById(
    organizationId: string,
    id: string,
  ): Promise<RegisteredAgent | null>;
  create(input: CreateAgentInput): Promise<RegisteredAgent>;
  update(
    organizationId: string,
    id: string,
    input: UpdateAgentInput,
  ): Promise<RegisteredAgent | null>;
  deactivate(
    organizationId: string,
    id: string,
  ): Promise<RegisteredAgent | null>;
}
