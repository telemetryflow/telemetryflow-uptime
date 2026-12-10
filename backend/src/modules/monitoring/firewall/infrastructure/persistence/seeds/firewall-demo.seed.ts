import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { BaseSeed } from '@/database/shared/BaseSeed';
import { FirewallDeviceEntity } from '../entities/FirewallDevice.entity';
import { FirewallRuleEntity } from '../entities/FirewallRule.entity';

/**
 * Sample firewall devices + rules for demo/dev.
 *
 * Rule #1 — NO mock/real data mixing. In real ingestion mode
 * (TELEMETRYFLOW_USE_MOCK !== 'true') the inventory MUST stay empty until a real
 * connector registers devices, otherwise fabricated rows render as if live.
 */
export class FirewallDemoSeed extends BaseSeed {
  name = 'FirewallDemoSeed';
  moduleName = 'monitoring-firewall';
  order = 1;

  async run(dataSource: DataSource): Promise<void> {
    if (process.env.TELEMETRYFLOW_USE_MOCK !== 'true') {
      this.logSkip('real mode (USE_MOCK!=true) — skipping sample firewall devices');
      return;
    }

    const orgResult = await dataSource.query(
      `SELECT organization_id FROM organizations WHERE code = 'TELEMETRIDATA' LIMIT 1`,
    );
    if (!orgResult.length) {
      this.log('No default organization found — skipping firewall seeds.');
      return;
    }
    const organizationId = orgResult[0].organization_id;

    const deviceRepo = dataSource.getRepository(FirewallDeviceEntity);
    const ruleRepo = dataSource.getRepository(FirewallRuleEntity);

    const existing = await deviceRepo.count();
    if (existing > 0) {
      this.logSkip(`${existing} firewall device(s) already exist — skipping`);
      return;
    }

    this.log('Seeding sample firewall devices + rules (mock mode)...');

    const paloId = uuidv4();
    const fortiId = uuidv4();

    await deviceRepo.save([
      deviceRepo.create({
        id: paloId,
        organizationId,
        name: 'edge-fw-pa-01',
        vendor: 'paloalto',
        model: 'PA-3220',
        firmware: '11.1.2',
        serial: 'PA3220-DEMO-01',
        mgmtIp: '10.0.0.10',
        haStatus: 'active',
        status: 'up',
        lastSeenAt: new Date(),
      }),
      deviceRepo.create({
        id: fortiId,
        organizationId,
        name: 'dc-fw-forti-01',
        vendor: 'fortinet',
        model: 'FortiGate-100F',
        firmware: '7.4.3',
        serial: 'FG100F-DEMO-01',
        mgmtIp: '10.0.0.11',
        haStatus: 'passive',
        status: 'degraded',
        lastSeenAt: new Date(),
      }),
    ]);

    await ruleRepo.save([
      ruleRepo.create({
        organizationId, deviceId: paloId, ruleName: 'allow-web-inbound', seq: 10,
        source: 'any', destination: '10.1.0.0/24', service: 'tcp/443',
        action: 'allow', enabled: true, hitCount: '482910',
      }),
      ruleRepo.create({
        organizationId, deviceId: paloId, ruleName: 'permit-any-any', seq: 20,
        source: 'any', destination: 'any', service: 'any',
        action: 'allow', enabled: true, hitCount: '12',
      }),
      ruleRepo.create({
        organizationId, deviceId: paloId, ruleName: 'legacy-unused', seq: 30,
        source: '10.9.9.0/24', destination: '10.2.0.0/24', service: 'tcp/8080',
        action: 'allow', enabled: true, hitCount: '0',
      }),
      ruleRepo.create({
        organizationId, deviceId: fortiId, ruleName: 'deny-bad-net', seq: 10,
        source: '203.0.113.0/24', destination: 'any', service: 'any',
        action: 'deny', enabled: true, hitCount: '9021',
      }),
    ]);

    this.log('Firewall demo seed complete (2 devices, 4 rules).');
  }
}
