import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { BadRequestException, Inject, NotFoundException } from '@nestjs/common';
import { assertTenantTarget, BlockedTargetError } from '@/shared/tenant-target-guard';
import { TestReachabilityCommand, TestReachabilityAdHocCommand } from '../commands/TestReachability.command';
import { NETWORK_DEVICE_REPOSITORY, INetworkDeviceRepository } from '../../domain/repositories/INetworkDeviceRepository';
import { NetworkDevice } from '../../domain/aggregates/NetworkDevice';
import {
  ReachabilityProbeService,
  ReachabilityProbeTarget,
} from '../../infrastructure/services/ReachabilityProbe.service';

export interface ReachabilityResult {
  reachable: boolean;
  latencyMs: number;
  method: string;
  error?: string;
  checkedAt: Date;
}

/** Probe targets are tenant input: no loopback, metadata or platform hosts. */
async function assertProbeTarget(host: string): Promise<void> {
  try {
    await assertTenantTarget(host);
  } catch (error) {
    if (error instanceof BlockedTargetError) {
      throw new BadRequestException(error.message);
    }
    throw error;
  }
}

@CommandHandler(TestReachabilityCommand)
export class TestReachabilityHandler implements ICommandHandler<TestReachabilityCommand> {
  constructor(
    @Inject(NETWORK_DEVICE_REPOSITORY)
    private readonly repo: INetworkDeviceRepository,
    private readonly probe: ReachabilityProbeService,
  ) {}

  async execute(cmd: TestReachabilityCommand): Promise<ReachabilityResult> {
    const device = await this.repo.findById(cmd.id, cmd.organizationId);
    if (!device) {
      throw new NotFoundException(`Network device ${cmd.id} not found`);
    }

    const target = this.deviceToTarget(device);
    await assertProbeTarget(target.host);
    const probed = await this.probe.probe(target);

    return {
      ...probed,
      latencyMs: Math.round(probed.latencyMs),
      checkedAt: new Date(),
    };
  }

  /** Build a probe target from a registered device aggregate. */
  private deviceToTarget(device: NetworkDevice): ReachabilityProbeTarget {
    const config = device.connectionConfig;
    return {
      host: device.managementIp ?? device.ipAddress,
      protocol: device.connectionProtocol,
      port: device.port ?? config?.port,
      credentials: (config?.credentials as Record<string, unknown> | undefined) ?? undefined,
    };
  }
}

@CommandHandler(TestReachabilityAdHocCommand)
export class TestReachabilityAdHocHandler implements ICommandHandler<TestReachabilityAdHocCommand> {
  constructor(private readonly probe: ReachabilityProbeService) {}

  async execute(cmd: TestReachabilityAdHocCommand): Promise<ReachabilityResult> {
    await assertProbeTarget(cmd.ipAddress);
    const probed = await this.probe.probe({
      host: cmd.ipAddress,
      protocol: cmd.connectionProtocol,
      port: cmd.port,
      credentials: cmd.credentials,
    });

    return {
      ...probed,
      latencyMs: Math.round(probed.latencyMs),
      checkedAt: new Date(),
    };
  }
}
