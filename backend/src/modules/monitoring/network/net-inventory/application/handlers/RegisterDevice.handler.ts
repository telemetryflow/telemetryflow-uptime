import { CommandHandler, ICommandHandler } from '@nestjs/cqrs';
import { Inject, ConflictException } from '@nestjs/common';
import { RegisterDeviceCommand } from '../commands/RegisterDevice.command';
import { NETWORK_DEVICE_REPOSITORY, INetworkDeviceRepository } from '../../domain/repositories/INetworkDeviceRepository';
import { NetworkDevice } from '../../domain/aggregates/NetworkDevice';
import { NetworkDeviceId } from '../../domain/value-objects/NetworkDeviceId';

@CommandHandler(RegisterDeviceCommand)
export class RegisterDeviceHandler implements ICommandHandler<RegisterDeviceCommand> {
  constructor(
    @Inject(NETWORK_DEVICE_REPOSITORY)
    private readonly repo: INetworkDeviceRepository,
  ) {}

  async execute(cmd: RegisterDeviceCommand): Promise<{ id: string }> {
    const existing = await this.repo.findByIpAddress(cmd.ipAddress, cmd.organizationId);
    if (existing) {
      throw new ConflictException(`A device with IP address ${cmd.ipAddress} already exists in this organization`);
    }

    const device = NetworkDevice.register({
      id: NetworkDeviceId.generate(),
      name: cmd.name,
      displayName: cmd.displayName,
      type: cmd.type as any,
      vendor: cmd.vendor,
      model: cmd.model,
      firmwareVersion: cmd.firmwareVersion,
      serialNumber: cmd.serialNumber,
      ipAddress: cmd.ipAddress,
      managementIp: cmd.managementIp,
      hostname: cmd.hostname,
      connectionProtocol: cmd.connectionProtocol as any,
      port: cmd.port,
      location: cmd.location,
      site: cmd.site,
      rack: cmd.rack,
      environment: cmd.environment as any,
      provider: (cmd.provider ?? 'on-premise') as any,
      region: cmd.region,
      connectionConfig: (cmd.connectionConfig ?? {}) as any,
      collectionConfig: cmd.collectionConfig as any,
      metadata: {},
      agentId: cmd.agentId,
      organizationId: cmd.organizationId,
      workspaceId: cmd.workspaceId,
      tenantId: cmd.tenantId,
    });

    if (cmd.tags?.length) {
      device.replaceTags(cmd.tags);
    }

    await this.repo.save(device);
    return { id: device.id.value };
  }
}
