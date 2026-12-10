import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, IsNull } from "typeorm";
import { GetAgentQuery } from "../queries";
import { AgentResponseDto } from "../dto";
import { AgentId } from "../../domain/value-objects";
import { IAgentRepository, AGENT_REPOSITORY } from "../../domain/repositories";
import {
  IAgentHealthRepository,
  AGENT_HEALTH_REPOSITORY,
  AgentHealthCheckRecord,
} from "../../infrastructure/persistence/IAgentHealthRepository";
import { VirtualMachineEntity } from "@/modules/monitoring/vm/infrastructure/persistence/entities";

@QueryHandler(GetAgentQuery)
export class GetAgentHandler implements IQueryHandler<GetAgentQuery> {
  constructor(
    @Inject(AGENT_REPOSITORY)
    private readonly agentRepository: IAgentRepository,
    @Inject(AGENT_HEALTH_REPOSITORY)
    private readonly healthRepository: IAgentHealthRepository,
    @InjectRepository(VirtualMachineEntity)
    private readonly vmRepository: Repository<VirtualMachineEntity>,
  ) {}

  // Derive status from heartbeat age — stored status stays 'healthy' forever
  // for dead agents (pod deleted, node replaced). See ListAgentsHandler.
  private static readonly OFFLINE_AFTER_MS = 5 * 60 * 1000;
  private static deriveStatus(stored: string, hb: Date | null | undefined): string {
    return hb && Date.now() - hb.getTime() > this.OFFLINE_AFTER_MS ? "offline" : stored;
  }

  async execute(query: GetAgentQuery): Promise<AgentResponseDto> {
    const agentId = AgentId.fromString(query.agentId);
    const [agent, latestHealth] = await Promise.all([
      this.agentRepository.findById(agentId),
      this.healthRepository.findLatestByAgentId(query.agentId),
    ]);

    if (!agent) {
      throw new NotFoundException(`Agent with id '${query.agentId}' not found`);
    }

    // Tenant isolation: a caller scoped to an org may only read its own agents.
    // Org-less callers (platform super-admin) bypass, matching ListAgentsHandler.
    if (
      query.organizationId &&
      agent.getOrganizationId() !== query.organizationId
    ) {
      throw new NotFoundException(`Agent with id '${query.agentId}' not found`);
    }

    const { latestMetrics, systemInfo, hostContext } =
      extractMetricsFromHealth(latestHealth);

    // Fallback chain: health metrics → agent labels → linked VM record
    let resolvedHostContext =
      hostContext || hostContextFromLabels(agent.getLabels());

    if (!resolvedHostContext) {
      resolvedHostContext = await this.hostContextFromLinkedVM(agent.getId().getValue());
    }

    return {
      id: agent.getId().getValue(),
      name: agent.getName(),
      type: agent.getType().getValue(),
      host: agent.getHost(),
      port: agent.getPort(),
      status: GetAgentHandler.deriveStatus(agent.getStatus().getValue(), agent.getLastHeartbeat()),
      version: agent.getVersion(),
      labels: agent.getLabels(),
      config: agent.getConfig(),
      lastHeartbeat: agent.getLastHeartbeat(),
      organizationId: agent.getOrganizationId(),
      workspaceId: agent.getWorkspaceId(),
      tenantId: agent.getTenantId(),
      createdAt: agent.getCreatedAt(),
      updatedAt: agent.getUpdatedAt(),
      latestMetrics,
      systemInfo,
      hostContext: resolvedHostContext,
    };
  }

  /**
   * Third fallback: look up the linked VirtualMachine record by agent_id
   * to get provider/region that was resolved from Organization → Region chain.
   */
  private async hostContextFromLinkedVM(
    agentId: string,
  ): Promise<{ type: "vm"; provider: string; region?: string; instanceType?: string; vmId?: string; vmName?: string } | undefined> {
    const vm = await this.vmRepository.findOne({
      where: { agentId, deletedAt: IsNull() },
      select: ["id", "name", "provider", "region", "instanceType"],
    });
    if (!vm || !vm.provider) return undefined;
    return {
      type: "vm" as const,
      provider: vm.provider,
      region: vm.region || undefined,
      instanceType: vm.instanceType || undefined,
      vmId: vm.id,
      vmName: vm.name,
    };
  }
}

/**
 * Extract typed latestMetrics, systemInfo, and hostContext from the raw
 * JSONB metrics column stored in agent_health_checks.
 *
 * Handles TWO payload formats:
 * 1. Nested (from typed AgentHostMetricsDto): { cpu: {...}, memory: {...}, ... }
 * 2. Flat Go agent SystemInfo: { systemInfo: { cpuCores, cpuUsage, memoryTotal, ... } }
 */
export function extractMetricsFromHealth(
  health: AgentHealthCheckRecord | null,
): Pick<AgentResponseDto, "latestMetrics" | "systemInfo" | "hostContext"> {
  if (!health || !health.metrics) {
    return {};
  }

  const m = health.metrics as Record<string, any>;

  // The Go agent wraps all data inside a flat "systemInfo" object
  const si = m.systemInfo || m.system_info;

  // ─── latestMetrics ─────────────────────────────────────────────────
  let latestMetrics: any;

  if (m.cpu || m.memory) {
    // Already in nested format (from typed AgentHostMetricsDto)
    latestMetrics = {
      cpu: m.cpu,
      memory: m.memory,
      disk: m.disk,
      network: m.network,
      loadAvg: m.loadAvg,
      pageFaults: m.pageFaults,
      tcp: m.tcp,
      systemCalls: m.systemCalls,
      container: m.container,
    };
  } else if (si) {
    // Flat Go agent SystemInfo → transform to nested structure
    latestMetrics = {
      cpu:
        si.cpuCores || si.cpuUsage != null
          ? {
              usage: si.cpuUsage,
              cores: si.cpuCores || si.cpuPhysicalCores,
              threads: si.cpuLogicalCores,
              model: si.cpuModel,
              frequency: si.cpuMhz,
              perCore: si.cpuPerCore?.map((c: any) => c.usage),
            }
          : undefined,
      memory:
        si.memoryTotal || si.memoryUsage != null
          ? {
              total: si.memoryTotal,
              used: si.memoryUsed,
              free: si.memoryFree,
              available: si.memoryAvailable,
              usedPercent: si.memoryUsage,
              buffers: si.memoryBuffers,
              cached: si.memoryCached,
              swapTotal: si.swapTotal,
              swapUsed: si.swapUsed,
              swapFree: si.swapFree,
              swapUsedPercent: si.swapUsage,
            }
          : undefined,
      disk:
        si.diskTotal != null
          ? [
              {
                path: "/",
                total: si.diskTotal,
                used: si.diskUsed,
                free: si.diskAvailable,
                usedPercent: si.diskUsage,
                iops: si.diskIops,
                latencyRead: si.diskLatencyRead,
                latencyWrite: si.diskLatencyWrite,
                readBytes: si.diskReadBytes,
                writeBytes: si.diskWriteBytes,
              },
            ]
          : undefined,
      network: si.networkInterfaces?.length
        ? si.networkInterfaces.map((n: any) => ({
            interface: n.name,
            bytesRecv: n.bytesRecv,
            bytesSent: n.bytesSent,
            packetsRecv: n.packetsRecv,
            packetsSent: n.packetsSent,
            errIn: n.errorsIn,
            errOut: n.errorsOut,
            dropIn: n.dropsIn,
            dropOut: n.dropsOut,
          }))
        : si.networkBytesSent || si.networkBytesRecv
          ? [
              {
                interface: "total",
                bytesRecv: si.networkBytesRecv,
                bytesSent: si.networkBytesSent,
                packetsRecv: si.networkPacketsRecv,
                packetsSent: si.networkPacketsSent,
                errIn: si.networkErrorsIn,
                errOut: si.networkErrorsOut,
                dropIn: si.networkDropsIn,
                dropOut: si.networkDropsOut,
                bytesSentRate: si.networkBytesSentRate,
                bytesRecvRate: si.networkBytesRecvRate,
              },
            ]
          : undefined,
      loadAvg:
        si.loadAvg1 != null || si.loadAvg5 != null
          ? { load1: si.loadAvg1, load5: si.loadAvg5, load15: si.loadAvg15 }
          : undefined,
      pageFaults:
        si.pageFaultsMajor != null || si.pageFaultsMinor != null
          ? { major: si.pageFaultsMajor, minor: si.pageFaultsMinor }
          : undefined,
      tcp:
        si.tcpConnectionsEstablished != null
          ? {
              established: si.tcpConnectionsEstablished,
              timeWait: si.tcpConnectionsTimeWait,
              closeWait: si.tcpConnectionsCloseWait,
              listen: si.tcpConnectionsListen,
              retransmits: si.tcpRetransmits,
            }
          : undefined,
      systemCalls: si.systemCalls,
      container: si.isContainer
        ? { name: si.containerName, image: si.containerImage }
        : undefined,
    };
  }

  // ─── systemInfo ────────────────────────────────────────────────────
  const systemInfo = si
    ? {
        hostname: si.hostname,
        os: si.os,
        platform: si.platform,
        platformFamily: si.platformFamily || si.platform_family,
        platformVersion:
          si.platformVersion || si.platform_version || si.osVersion,
        kernelVersion: si.kernelVersion || si.kernel_version,
        kernelArch: si.kernelArch || si.kernel_arch || si.architecture,
        virtualizationSystem:
          si.virtualizationSystem ||
          si.virtualization_system ||
          si.virtualizationType,
        virtualizationRole:
          si.virtualizationRole || si.virtualization_role,
        hostId: si.hostId || si.host_id,
        uptime: si.uptime,
        bootTime: si.bootTime || si.boot_time,
        procs: si.procs || si.processCount,
        timezone: si.timezone,
        timezoneOffset: si.timezoneOffset || si.timezone_offset,
      }
    : undefined;

  // ─── hostContext ───────────────────────────────────────────────────
  const hc = m.hostContext || m.host_context || m.host;
  let hostContext = hc && hc.type ? { ...hc } : undefined;

  // Build from Go agent flat fields if no explicit host context
  if (!hostContext && si && (si.isVirtualized || si.cloudProvider)) {
    hostContext = {
      type: "vm" as const,
      provider: si.cloudProvider,
      region: si.cloudRegion,
      instanceType: si.cloudInstanceType,
      vmId: si.cloudInstanceId,
      vmName: si.hostname,
    };
  }

  return { latestMetrics, systemInfo, hostContext };
}

/**
 * Build a minimal hostContext from agent labels when health-check metrics
 * don't provide one (e.g. seed agents with no health records, or Docker agents
 * that don't report cloud metadata).
 *
 * Recognised label keys: cloud.provider / provider, cloud.region / region
 */
export function hostContextFromLabels(
  labels?: Record<string, string> | null,
): { type: "vm"; provider: string; region?: string } | undefined {
  if (!labels) return undefined;

  const provider =
    labels["cloud.provider"] || labels["provider"];
  if (!provider) return undefined;

  return {
    type: "vm" as const,
    provider,
    region:
      labels["cloud.region"] || labels["region"] || undefined,
  };
}

/**
 * Batch-fetch hostContext from linked VirtualMachine records for multiple agents.
 * Returns a Map<agentId, hostContext>.
 */
export async function batchHostContextFromVMs(
  vmRepository: Repository<VirtualMachineEntity>,
  agentIds: string[],
): Promise<Map<string, { type: "vm"; provider: string; region?: string; instanceType?: string; vmId?: string; vmName?: string }>> {
  const result = new Map<string, any>();
  if (agentIds.length === 0) return result;

  const vms = await vmRepository.find({
    where: agentIds.map((id) => ({ agentId: id, deletedAt: IsNull() })),
    select: ["id", "name", "provider", "region", "instanceType", "agentId"],
  });

  for (const vm of vms) {
    if (vm.agentId && vm.provider) {
      result.set(vm.agentId, {
        type: "vm" as const,
        provider: vm.provider,
        region: vm.region || undefined,
        instanceType: vm.instanceType || undefined,
        vmId: vm.id,
        vmName: vm.name,
      });
    }
  }

  return result;
}
