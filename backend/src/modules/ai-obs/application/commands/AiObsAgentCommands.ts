/**
 * AI Observability — Agent Registry mutation commands (Wave 7).
 */
import type {
  CreateAgentInput,
  UpdateAgentInput,
} from "../../domain/repositories/IAiObsAgentRepository";

export class CreateRegisteredAgentCommand {
  constructor(public readonly input: CreateAgentInput) {}
}

export class UpdateRegisteredAgentCommand {
  constructor(
    public readonly organizationId: string,
    public readonly id: string,
    public readonly input: UpdateAgentInput,
  ) {}
}

export class DeactivateRegisteredAgentCommand {
  constructor(
    public readonly organizationId: string,
    public readonly id: string,
  ) {}
}
