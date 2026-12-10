import { CommandHandler, ICommandHandler, EventBus } from "@nestjs/cqrs";
import { Inject, Logger, NotFoundException } from "@nestjs/common";
import { RecordHeartbeatCommand } from "../commands";
import { AgentId, AgentStatusEnum } from "../../domain/value-objects";
import { Agent } from "../../domain/aggregates/Agent";
import { AgentHeartbeatReceivedEvent } from "../../domain/events";
import { IAgentRepository, AGENT_REPOSITORY } from "../../domain/repositories";
import {
  IAgentHealthRepository,
  AGENT_HEALTH_REPOSITORY,
} from "../../infrastructure/persistence/IAgentHealthRepository";

@CommandHandler(RecordHeartbeatCommand)
export class RecordHeartbeatHandler implements ICommandHandler<RecordHeartbeatCommand> {
  private readonly logger = new Logger(RecordHeartbeatHandler.name);

  constructor(
    @Inject(AGENT_REPOSITORY)
    private readonly agentRepository: IAgentRepository,
    @Inject(AGENT_HEALTH_REPOSITORY)
    private readonly healthRepository: IAgentHealthRepository,
    private readonly eventBus: EventBus,
  ) {}

  async execute(command: RecordHeartbeatCommand): Promise<void> {
    const metricsKeys = command.metrics ? Object.keys(command.metrics) : [];
    const si = (command.metrics as any)?.systemInfo;
    this.logger.debug(
      `Heartbeat from '${command.agentId}': metricsKeys=[${metricsKeys.join(",")}]` +
        (si
          ? `, systemInfo.hostname=${si.hostname}, cpuCores=${si.cpuCores}, memoryTotal=${si.memoryTotal}`
          : ", systemInfo=absent"),
    );

    const agentId = AgentId.fromString(command.agentId);
    let agent = await this.agentRepository.findById(agentId);

    // The agent id is client-supplied: never touch another tenant's record.
    if (agent && agent.getOrganizationId() !== command.organizationId) {
      throw new NotFoundException(`Agent '${command.agentId}' not found`);
    }

    // Auto-register agent on first heartbeat
    if (!agent) {
      if (!command.organizationId) {
        this.logger.warn(
          `Cannot auto-register agent '${command.agentId}': no organizationId from API key`,
        );
        throw new Error(
          `Agent '${command.agentId}' not found and cannot be auto-registered without organization context`,
        );
      }

      const m = command.metrics as Record<string, any> | undefined;
      const si = m?.systemInfo || m?.system_info;
      const hostname =
        si?.hostname ||
        m?.hostname ||
        `agent-${command.agentId.substring(0, 8)}`;
      const agentName =
        m?.agentName || m?.agent_name || m?.name || si?.hostname || hostname;

      agent = Agent.create({
        id: command.agentId,
        name: agentName,
        type: "tfo-agent",
        host: hostname,
        organizationId: command.organizationId,
        workspaceId: command.workspaceId,
        labels: command.labels,
      });

      this.logger.log(
        `Auto-registered agent '${command.agentId}' (${hostname}) for org ${command.organizationId}`,
      );
    }

    // Update agent metadata from systemInfo + labels on subsequent heartbeats
    // (fills in host/version/labels that may have been missing during auto-registration)
    const mUpd = command.metrics as Record<string, any> | undefined;
    const siUpd = mUpd?.systemInfo || mUpd?.system_info;
    const updates: Record<string, any> = {};
    if (siUpd) {
      if (siUpd.hostname && agent.getHost() !== siUpd.hostname) {
        updates.host = siUpd.hostname;
        // Also update name if it was auto-generated from old hostname or container ID
        const currentName = agent.getName();
        if (
          currentName === agent.getHost() ||
          currentName.startsWith("agent-") ||
          /^[0-9a-f]{12}$/.test(currentName)
        ) {
          updates.name = siUpd.hostname;
        }
      }
      if (siUpd.agentVersion && agent.getVersion() !== siUpd.agentVersion) {
        updates.version = siUpd.agentVersion;
      }
    }
    if (command.labels && Object.keys(command.labels).length > 0) {
      const current = agent.getLabels() || {};
      const merged = { ...current, ...command.labels };
      if (JSON.stringify(current) !== JSON.stringify(merged)) {
        updates.labels = merged;
      }
    }
    if (Object.keys(updates).length > 0) {
      agent.update(updates);
    }

    // Determine status
    const status = command.status
      ? Object.values(AgentStatusEnum).find((s) => s === command.status) ||
        AgentStatusEnum.HEALTHY
      : AgentStatusEnum.HEALTHY;

    // Record heartbeat on agent
    agent.recordHeartbeat(status);

    // Save agent first (must exist before health check FK reference)
    await this.agentRepository.save(agent);

    // Save health check record (references agent via FK)
    await this.healthRepository.save({
      agentId: command.agentId,
      status,
      responseTimeMs: command.responseTimeMs,
      metrics: command.metrics || {},
      checkedAt: new Date(),
    });

    // Publish domain events (status changes, registration, etc.)
    agent.domainEvents.forEach((event) => this.eventBus.publish(event));
    agent.clearEvents();

    // Publish heartbeat event on EVERY heartbeat (for VM sync, metrics pipeline, etc.)
    this.eventBus.publish(
      new AgentHeartbeatReceivedEvent(
        command.agentId,
        command.metrics || {},
        status,
        agent.getOrganizationId(),
        agent.getWorkspaceId(),
        agent.getTenantId(),
        agent.getLabels(),
      ),
    );
  }
}
