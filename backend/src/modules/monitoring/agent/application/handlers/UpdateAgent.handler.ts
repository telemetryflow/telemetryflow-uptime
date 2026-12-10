import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Inject, NotFoundException } from '@nestjs/common';
import { UpdateAgentCommand } from '../commands';
import { AgentId } from '../../domain/value-objects';
import { IAgentRepository, AGENT_REPOSITORY } from '../../domain/repositories';

@CommandHandler(UpdateAgentCommand)
export class UpdateAgentHandler implements ICommandHandler<UpdateAgentCommand> {
  constructor(
    @Inject(AGENT_REPOSITORY)
    private readonly agentRepository: IAgentRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: UpdateAgentCommand): Promise<void> {
    const agentId = AgentId.fromString(command.agentId);
    const agent = await this.agentRepository.findById(agentId);

    if (!agent) {
      throw new NotFoundException(`Agent with id '${command.agentId}' not found`);
    }

    // Tenant isolation: a caller scoped to an org may only mutate its own agents.
    // Org-less callers (platform super-admin) bypass, matching ListAgentsHandler.
    if (
      command.organizationId &&
      agent.getOrganizationId() !== command.organizationId
    ) {
      throw new NotFoundException(`Agent with id '${command.agentId}' not found`);
    }

    agent.update({
      name: command.name,
      host: command.host,
      port: command.port,
      version: command.version,
      labels: command.labels,
      config: command.config,
    });

    await this.agentRepository.save(agent);

    // Publish domain events
    agent.domainEvents.forEach((event) => this.eventBus.publish(event));
    agent.clearEvents();
  }
}
