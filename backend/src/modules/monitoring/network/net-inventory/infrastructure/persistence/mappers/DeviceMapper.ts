import { NetworkDevice } from '../../../domain/aggregates/NetworkDevice';
import { NetworkDeviceId } from '../../../domain/value-objects/NetworkDeviceId';
import { DeviceTag } from '../../../domain/entities/DeviceTag';
import { MonitoringRule } from '../../../domain/entities/MonitoringRule';
import { NetworkDeviceEntity } from '../entities/NetworkDevice.entity';
import { NetworkDeviceTagEntity } from '../entities/NetworkDeviceTag.entity';
import { NetworkMonitoringRuleEntity } from '../entities/NetworkMonitoringRule.entity';

export class DeviceMapper {
  static toDomain(entity: NetworkDeviceEntity): NetworkDevice {
    const tags = (entity.tags ?? []).map((t) =>
      DeviceTag.create({ id: t.id, deviceId: t.deviceId, key: t.key, value: t.value }),
    );
    const rules = (entity.rules ?? []).map((r) =>
      MonitoringRule.create({
        id: r.id,
        deviceId: r.deviceId,
        metric: r.metric,
        operator: r.operator,
        threshold: r.threshold,
        severity: r.severity,
        enabled: r.enabled,
      }),
    );

    return NetworkDevice.reconstitute({
      id: NetworkDeviceId.from(entity.id),
      name: entity.name,
      displayName: entity.displayName,
      type: entity.type as any,
      vendor: entity.vendor,
      model: entity.model,
      firmwareVersion: entity.firmwareVersion,
      serialNumber: entity.serialNumber,
      ipAddress: entity.ipAddress,
      managementIp: entity.managementIp,
      hostname: entity.hostname,
      connectionProtocol: entity.connectionProtocol as any,
      port: entity.port,
      location: entity.location,
      site: entity.site,
      rack: entity.rack,
      environment: entity.environment as any,
      provider: entity.provider as any,
      region: entity.region,
      status: entity.status as any,
      connectionConfig: entity.connectionConfig as any,
      collectionConfig: entity.collectionConfig as any,
      metadata: entity.metadata,
      lastSeenAt: entity.lastSeenAt,
      lastError: entity.lastError,
      errorCount: entity.errorCount,
      maintenanceUntil: entity.maintenanceUntil,
      agentId: entity.agentId,
      tags,
      rules,
      organizationId: entity.organizationId,
      workspaceId: entity.workspaceId,
      tenantId: entity.tenantId,
      createdAt: entity.createdAt,
      updatedAt: entity.updatedAt,
      deletedAt: entity.deletedAt,
    });
  }

  static toPersistence(domain: NetworkDevice): Partial<NetworkDeviceEntity> {
    const props = domain.getProps();
    return {
      id: props.id.value,
      name: props.name,
      displayName: props.displayName,
      type: props.type,
      vendor: props.vendor,
      model: props.model,
      firmwareVersion: props.firmwareVersion,
      serialNumber: props.serialNumber,
      ipAddress: props.ipAddress,
      managementIp: props.managementIp,
      hostname: props.hostname,
      connectionProtocol: props.connectionProtocol,
      port: props.port,
      location: props.location,
      site: props.site,
      rack: props.rack,
      environment: props.environment,
      provider: props.provider ?? 'on-premise',
      region: props.region,
      status: props.status,
      connectionConfig: props.connectionConfig,
      collectionConfig: props.collectionConfig,
      metadata: props.metadata,
      lastSeenAt: props.lastSeenAt,
      lastError: props.lastError,
      errorCount: props.errorCount,
      maintenanceUntil: props.maintenanceUntil,
      agentId: props.agentId,
      organizationId: props.organizationId,
      workspaceId: props.workspaceId,
      tenantId: props.tenantId,
    };
  }

  static tagToPersistence(tag: DeviceTag): Partial<NetworkDeviceTagEntity> {
    return { id: tag.id, deviceId: tag.deviceId, key: tag.key, value: tag.value };
  }

  static ruleToPersistence(rule: MonitoringRule): Partial<NetworkMonitoringRuleEntity> {
    return {
      id: rule.id,
      deviceId: rule.deviceId,
      metric: rule.metric,
      operator: rule.operator,
      threshold: rule.threshold,
      severity: rule.severity,
      enabled: rule.enabled,
    };
  }
}
