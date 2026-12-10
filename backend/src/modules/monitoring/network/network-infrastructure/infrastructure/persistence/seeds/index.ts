import { DataSource } from 'typeorm';
import { BaseSeed } from '../../../../../../../database/shared/BaseSeed';
import { NetworkProbeEntity } from '../entities/NetworkProbe.entity';
import { NetworkDeviceGroupEntity } from '../entities/NetworkDeviceGroup.entity';
import { NetworkDeviceTemplateEntity } from '../entities/NetworkDeviceTemplate.entity';

/**
 * Network Infrastructure Console — sample seed.
 *
 * Rule #1 — NO mock/real data mixing. This seeds a single sample probe + group
 * and two builtin vendor templates ONLY when TELEMETRYFLOW_USE_MOCK === 'true'.
 * In real ingestion mode the probe tree/health map MUST stay empty until a real
 * agent/probe registers, mirroring net-inventory's gated seed.
 */
export class NetworkInfrastructureSeed extends BaseSeed {
  name = 'NetworkInfrastructureSeed';
  moduleName = 'monitoring-network-infrastructure';
  order = 1;
  dependencies: string[] = [];

  async run(dataSource: DataSource): Promise<void> {
    if (process.env.TELEMETRYFLOW_USE_MOCK !== 'true') {
      this.logSkip('real mode (USE_MOCK!=true) — skipping sample network-infrastructure data');
      return;
    }

    const orgId = process.env.DEFAULT_ORGANIZATION_ID ?? '00000000-0000-0000-0000-000000000001';

    const probeRepo = dataSource.getRepository(NetworkProbeEntity);
    const groupRepo = dataSource.getRepository(NetworkDeviceGroupEntity);
    const templateRepo = dataSource.getRepository(NetworkDeviceTemplateEntity);

    // ── Probe + group ──────────────────────────────────────────────────────────
    const existingProbes = await probeRepo.count();
    if (existingProbes === 0) {
      this.log('Seeding sample network probe + group...');
      const probe = await probeRepo.save(
        probeRepo.create({
          organizationId: orgId,
          name: 'Local Probe',
          status: 'up',
          lastSeenAt: new Date(),
        }),
      );

      await groupRepo.save(
        groupRepo.create({
          organizationId: orgId,
          probeId: probe.id,
          name: 'Datacenter 1',
        }),
      );
      this.logSuccess('Seeded sample probe + device group');
    } else {
      this.logSkip(`${existingProbes} probe(s) already exist — skipping probe/group seed`);
    }

    // ── Builtin device templates ────────────────────────────────────────────────
    const existingBuiltins = await templateRepo.count({ where: { isBuiltin: true } });
    if (existingBuiltins === 0) {
      this.log('Seeding builtin device templates...');
      await templateRepo.save([
        templateRepo.create({
          organizationId: undefined,
          vendor: 'Cisco',
          modelPattern: 'Catalyst*',
          name: 'Cisco Catalyst Switch',
          isBuiltin: true,
          sensorBundle: [
            { sensorType: 'cisco_cpu', protocol: 'snmp_v2c' },
            { sensorType: 'cisco_memory', protocol: 'snmp_v2c' },
            { sensorType: 'snmp_interface_traffic_in', protocol: 'snmp_v2c' },
            { sensorType: 'snmp_interface_traffic_out', protocol: 'snmp_v2c' },
            { sensorType: 'snmp_temperature', protocol: 'snmp_v2c' },
          ],
        }),
        templateRepo.create({
          organizationId: undefined,
          vendor: 'Juniper',
          modelPattern: 'MX*',
          name: 'Juniper MX Router',
          isBuiltin: true,
          sensorBundle: [
            { sensorType: 'juniper_cpu', protocol: 'snmp_v2c' },
            { sensorType: 'snmp_memory_usage', protocol: 'snmp_v2c' },
            { sensorType: 'snmp_interface_errors', protocol: 'snmp_v2c' },
            { sensorType: 'bgp_session', protocol: 'snmp_v2c' },
          ],
        }),
      ]);
      this.logSuccess('Seeded 2 builtin device templates');
    } else {
      this.logSkip(`${existingBuiltins} builtin template(s) already exist — skipping template seed`);
    }
  }
}

export const NetworkInfrastructureSeeds = [NetworkInfrastructureSeed];
