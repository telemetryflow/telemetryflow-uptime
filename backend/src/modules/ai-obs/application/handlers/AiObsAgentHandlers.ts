/**
 * AI Observability — Agent Registry + Findings CQRS handlers (Wave 7).
 *
 * Query handlers delegate to the PG agent repository / findings service.
 * Command handlers apply mutations. No domain logic beyond org-scoping and
 * NotFound mapping (thrown at the controller when a handler returns null).
 */
import { QueryHandler, IQueryHandler, CommandHandler, ICommandHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import {
  AI_OBS_AGENT_REPOSITORY,
  type IAiObsAgentRepository,
  type RegisteredAgent,
  type Paginated,
} from "../../domain/repositories/IAiObsAgentRepository";
import {
  ListRegisteredAgentsQuery,
  GetRegisteredAgentQuery,
  GetAiObsFindingsQuery,
} from "../queries/AiObsAgentQueries";
import {
  CreateRegisteredAgentCommand,
  UpdateRegisteredAgentCommand,
  DeactivateRegisteredAgentCommand,
} from "../commands/AiObsAgentCommands";
import {
  AiObsFindingsService,
  type AiObsFindingsResult,
} from "../services/AiObsFindings.service";

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 200);
}

@QueryHandler(ListRegisteredAgentsQuery)
export class ListRegisteredAgentsHandler
  implements IQueryHandler<ListRegisteredAgentsQuery>
{
  constructor(
    @Inject(AI_OBS_AGENT_REPOSITORY)
    private readonly repo: IAiObsAgentRepository,
  ) {}

  async execute(
    query: ListRegisteredAgentsQuery,
  ): Promise<Paginated<RegisteredAgent>> {
    return this.repo.list(query.organizationId, query.filter);
  }
}

@QueryHandler(GetRegisteredAgentQuery)
export class GetRegisteredAgentHandler
  implements IQueryHandler<GetRegisteredAgentQuery>
{
  constructor(
    @Inject(AI_OBS_AGENT_REPOSITORY)
    private readonly repo: IAiObsAgentRepository,
  ) {}

  async execute(query: GetRegisteredAgentQuery): Promise<RegisteredAgent> {
    const agent = await this.repo.getById(query.organizationId, query.id);
    if (!agent) {
      throw new NotFoundException(`Registered agent ${query.id} not found`);
    }
    return agent;
  }
}

@QueryHandler(GetAiObsFindingsQuery)
export class GetAiObsFindingsHandler
  implements IQueryHandler<GetAiObsFindingsQuery>
{
  constructor(private readonly findings: AiObsFindingsService) {}

  async execute(query: GetAiObsFindingsQuery): Promise<AiObsFindingsResult> {
    return this.findings.getFindings(
      query.organizationId,
      query.from,
      query.to,
    );
  }
}

@CommandHandler(CreateRegisteredAgentCommand)
export class CreateRegisteredAgentHandler
  implements ICommandHandler<CreateRegisteredAgentCommand>
{
  constructor(
    @Inject(AI_OBS_AGENT_REPOSITORY)
    private readonly repo: IAiObsAgentRepository,
  ) {}

  async execute(
    command: CreateRegisteredAgentCommand,
  ): Promise<RegisteredAgent> {
    const slug = command.input.slug?.trim()
      ? slugify(command.input.slug)
      : slugify(command.input.name);
    return this.repo.create({ ...command.input, slug });
  }
}

@CommandHandler(UpdateRegisteredAgentCommand)
export class UpdateRegisteredAgentHandler
  implements ICommandHandler<UpdateRegisteredAgentCommand>
{
  constructor(
    @Inject(AI_OBS_AGENT_REPOSITORY)
    private readonly repo: IAiObsAgentRepository,
  ) {}

  async execute(
    command: UpdateRegisteredAgentCommand,
  ): Promise<RegisteredAgent> {
    const agent = await this.repo.update(
      command.organizationId,
      command.id,
      command.input,
    );
    if (!agent) {
      throw new NotFoundException(`Registered agent ${command.id} not found`);
    }
    return agent;
  }
}

@CommandHandler(DeactivateRegisteredAgentCommand)
export class DeactivateRegisteredAgentHandler
  implements ICommandHandler<DeactivateRegisteredAgentCommand>
{
  constructor(
    @Inject(AI_OBS_AGENT_REPOSITORY)
    private readonly repo: IAiObsAgentRepository,
  ) {}

  async execute(
    command: DeactivateRegisteredAgentCommand,
  ): Promise<RegisteredAgent> {
    const agent = await this.repo.deactivate(
      command.organizationId,
      command.id,
    );
    if (!agent) {
      throw new NotFoundException(`Registered agent ${command.id} not found`);
    }
    return agent;
  }
}

export const AiObsAgentQueryHandlers = [
  ListRegisteredAgentsHandler,
  GetRegisteredAgentHandler,
  GetAiObsFindingsHandler,
];

export const AiObsAgentCommandHandlers = [
  CreateRegisteredAgentHandler,
  UpdateRegisteredAgentHandler,
  DeactivateRegisteredAgentHandler,
];
