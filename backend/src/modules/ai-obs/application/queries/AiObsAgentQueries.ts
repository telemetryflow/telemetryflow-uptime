/**
 * AI Observability — Agent Registry + Findings read queries (Wave 7).
 */
import type { ListAgentsFilter } from "../../domain/repositories/IAiObsAgentRepository";

export class ListRegisteredAgentsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly filter: ListAgentsFilter,
  ) {}
}

export class GetRegisteredAgentQuery {
  constructor(
    public readonly organizationId: string,
    public readonly id: string,
  ) {}
}

export class GetAiObsFindingsQuery {
  constructor(
    public readonly organizationId: string,
    public readonly from: Date,
    public readonly to: Date,
  ) {}
}
