import { DataSource } from 'typeorm';
import { BaseSeed } from '../../../../../../../database/shared/BaseSeed';
import { NetworkDeviceEntity } from '../entities/NetworkDevice.entity';
import { defaultCollectionConfig } from '../../../domain/value-objects/CollectionConfig';

export class NetworkDevicesSeed extends BaseSeed {
  name = 'NetworkDevicesSeed';
  moduleName = 'monitoring-net-inventory';
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    // Rule #1 — NO mock/real data mixing. These are sample devices; in real
    // ingestion mode (TELEMETRYFLOW_USE_MOCK !== "true") the inventory MUST stay
    // empty until a real SNMP/discovery collector registers devices, otherwise
    // fabricated Cisco/Arista rows render as if they were live. Mirrors the gate
    // already used by network-map.seed.ts.
    if (process.env.TELEMETRYFLOW_USE_MOCK !== 'true') {
      this.logSkip('real mode (USE_MOCK!=true) — skipping sample network devices');
      return;
    }

    this.log('Seeding network devices...');

    const repo = dataSource.getRepository(NetworkDeviceEntity);

    const existing = await repo.count();
    if (existing > 0) {
      this.logSkip(`${existing} device(s) already exist — skipping`);
      return;
    }

    const orgId = process.env.DEFAULT_ORGANIZATION_ID ?? '00000000-0000-0000-0000-000000000001';

    const devices: Partial<NetworkDeviceEntity>[] = [
      {
        name: 'core-router-01',
        displayName: 'Core Router 01',
        type: 'router',
        vendor: 'Cisco',
        model: 'ASR 1001-X',
        ipAddress: '10.0.0.1',
        connectionProtocol: 'snmp-v2c',
        port: 161,
        site: 'dc-primary',
        rack: 'rack-01',
        environment: 'production',
        provider: 'on-premise',
        status: 'online',
        connectionConfig: { community: 'public' },
        collectionConfig: defaultCollectionConfig(),
        metadata: { role: 'core-routing' },
        organizationId: orgId,
      },
      {
        name: 'core-router-02',
        displayName: 'Core Router 02',
        type: 'router',
        vendor: 'Cisco',
        model: 'ASR 1001-X',
        ipAddress: '10.0.0.2',
        connectionProtocol: 'snmp-v2c',
        port: 161,
        site: 'dc-primary',
        rack: 'rack-01',
        environment: 'production',
        provider: 'on-premise',
        status: 'online',
        connectionConfig: { community: 'public' },
        collectionConfig: defaultCollectionConfig(),
        metadata: { role: 'core-routing' },
        organizationId: orgId,
      },
      {
        name: 'access-switch-01',
        displayName: 'Access Switch 01',
        type: 'switch',
        vendor: 'Arista',
        model: 'DCS-7050CX3-32S',
        ipAddress: '10.0.1.1',
        connectionProtocol: 'snmp-v3',
        port: 161,
        site: 'dc-primary',
        rack: 'rack-02',
        environment: 'production',
        provider: 'on-premise',
        status: 'online',
        connectionConfig: { username: 'monitor', authProtocol: 'SHA', privProtocol: 'AES' },
        collectionConfig: defaultCollectionConfig(),
        metadata: { layer: 'access' },
        organizationId: orgId,
      },
      {
        name: 'firewall-perimeter-01',
        displayName: 'Perimeter Firewall',
        type: 'firewall',
        vendor: 'Palo Alto Networks',
        model: 'PA-5250',
        ipAddress: '10.0.2.1',
        connectionProtocol: 'api',
        port: 443,
        site: 'dc-primary',
        rack: 'rack-03',
        environment: 'production',
        provider: 'on-premise',
        status: 'online',
        connectionConfig: { apiKey: '***' },
        collectionConfig: { snmpEnabled: false, pingEnabled: true, pollIntervalSeconds: 30 },
        metadata: { role: 'perimeter-security' },
        organizationId: orgId,
      },
      {
        name: 'fw-internal-01',
        displayName: 'Internal Firewall',
        type: 'firewall',
        vendor: 'Fortinet',
        model: 'FortiGate 600E',
        ipAddress: '10.0.2.2',
        connectionProtocol: 'snmp-v2c',
        port: 161,
        site: 'dc-primary',
        rack: 'rack-03',
        environment: 'production',
        provider: 'on-premise',
        status: 'online',
        connectionConfig: { community: 'private' },
        collectionConfig: defaultCollectionConfig(),
        metadata: { role: 'internal-segmentation' },
        organizationId: orgId,
      },
      {
        name: 'lb-prod-01',
        displayName: 'Production Load Balancer',
        type: 'load-balancer',
        vendor: 'F5',
        model: 'BIG-IP i5800',
        ipAddress: '10.0.3.1',
        connectionProtocol: 'snmp-v2c',
        port: 161,
        site: 'dc-primary',
        rack: 'rack-04',
        environment: 'production',
        provider: 'on-premise',
        status: 'online',
        connectionConfig: { community: 'public' },
        collectionConfig: defaultCollectionConfig(),
        metadata: { virtualServers: 12 },
        organizationId: orgId,
      },
      {
        name: 'wlc-campus-01',
        displayName: 'Campus Wireless Controller',
        type: 'wlc',
        vendor: 'HPE/Aruba',
        model: 'Aruba 9004',
        ipAddress: '10.0.4.1',
        connectionProtocol: 'snmp-v2c',
        port: 161,
        site: 'campus',
        rack: 'comm-closet-1',
        environment: 'production',
        provider: 'on-premise',
        status: 'online',
        connectionConfig: { community: 'public' },
        collectionConfig: defaultCollectionConfig(),
        metadata: { apCount: 48 },
        organizationId: orgId,
      },
      {
        name: 'vpn-gw-01',
        displayName: 'VPN Gateway',
        type: 'vpn-gateway',
        vendor: 'Cisco',
        model: 'ASA 5585-X',
        ipAddress: '10.0.5.1',
        connectionProtocol: 'snmp-v2c',
        port: 161,
        site: 'dc-primary',
        rack: 'rack-05',
        environment: 'production',
        provider: 'on-premise',
        status: 'degraded',
        lastError: 'High CPU utilization detected',
        errorCount: 3,
        connectionConfig: { community: 'public' },
        collectionConfig: defaultCollectionConfig(),
        metadata: { activeSessions: 245 },
        organizationId: orgId,
      },
    ];

    await repo.save(devices as NetworkDeviceEntity[]);
    this.logSuccess(`Seeded ${devices.length} network devices`);
  }
}

export const NetInventorySeeds = [NetworkDevicesSeed];
