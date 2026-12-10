import { CommandHandler, ICommandHandler, EventBus } from '@nestjs/cqrs';
import { Inject, ConflictException } from '@nestjs/common';
import { RegisterAgentCommand } from '../commands';
import { Agent } from '../../domain/aggregates';
import { IAgentRepository, AGENT_REPOSITORY } from '../../domain/repositories';

@CommandHandler(RegisterAgentCommand)
export class RegisterAgentHandler implements ICommandHandler<RegisterAgentCommand> {
  constructor(
    @Inject(AGENT_REPOSITORY)
    private readonly agentRepository: IAgentRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: RegisterAgentCommand): Promise<string> {
    // Check if agent with same name exists in organization
    const existingByName = await this.agentRepository.findByName(
      command.name,
      command.organizationId,
    );
    if (existingByName) {
      throw new ConflictException(`Agent with name '${command.name}' already exists`);
    }

    // Check if agent with same host exists in organization
    const existingByHost = await this.agentRepository.findByHost(
      command.host,
      command.organizationId,
    );
    if (existingByHost) {
      throw new ConflictException(`Agent with host '${command.host}' already exists`);
    }

    // Create agent
    const agent = Agent.create({
      name: command.name,
      type: command.type,
      host: command.host,
      port: command.port,
      version: command.version,
      labels: command.labels,
      config: command.config,
      organizationId: command.organizationId,
      workspaceId: command.workspaceId,
      tenantId: command.tenantId,
    });

    // Save agent
    await this.agentRepository.save(agent);

    // Publish domain events
    agent.domainEvents.forEach((event) => this.eventBus.publish(event));
    agent.clearEvents();

    return agent.getId().getValue();
  }
}
