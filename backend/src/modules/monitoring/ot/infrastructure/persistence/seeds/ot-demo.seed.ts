import { DataSource } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { BaseSeed } from '@/database/shared/BaseSeed';
import { OtDeviceEntity } from '../entities/OtDevice.entity';
import { OtTagEntity } from '../entities/OtTag.entity';
import { OtPurdueZoneEntity } from '../entities/OtPurdueZone.entity';

/**
 * Sample OT devices + tags + Purdue zones for demo/dev.
 *
 * Rule #1 — NO mock/real data mixing. In real ingestion mode
 * (TELEMETRYFLOW_USE_MOCK !== 'true') the inventory MUST stay empty until a real
 * connector registers devices, otherwise fabricated rows render as if live.
 */
export class OtDemoSeed extends BaseSeed {
  name = 'OtDemoSeed';
  moduleName = 'monitoring-ot';
  order = 1;

  async run(dataSource: DataSource): Promise<void> {
    if (process.env.TELEMETRYFLOW_USE_MOCK !== 'true') {
      this.logSkip('real mode (USE_MOCK!=true) — skipping sample OT devices');
      return;
    }

    const orgResult = await dataSource.query(
      `SELECT organization_id FROM organizations WHERE code = 'TELEMETRIDATA' LIMIT 1`,
    );
    if (!orgResult.length) {
      this.log('No default organization found — skipping OT seeds.');
      return;
    }
    const organizationId = orgResult[0].organization_id;

    const deviceRepo = dataSource.getRepository(OtDeviceEntity);
    const tagRepo = dataSource.getRepository(OtTagEntity);
    const zoneRepo = dataSource.getRepository(OtPurdueZoneEntity);

    const existing = await deviceRepo.count();
    if (existing > 0) {
      this.logSkip(`${existing} OT device(s) already exist — skipping`);
      return;
    }

    this.log('Seeding sample OT devices + tags + Purdue zones (mock mode)...');

    // ── Purdue zones (levels 0–3) ──────────────────────────────────────────────
    await zoneRepo.save([
      zoneRepo.create({
        organizationId,
        name: 'Field / Process (L0)',
        level: 0,
        policy: { allowedZones: [1] },
        description: 'Sensors and actuators on the plant floor',
      }),
      zoneRepo.create({
        organizationId,
        name: 'Basic Control (L1)',
        level: 1,
        policy: { allowedZones: [0, 2] },
        description: 'PLCs and RTUs',
      }),
      zoneRepo.create({
        organizationId,
        name: 'Supervisory (L2)',
        level: 2,
        policy: { allowedZones: [1, 3] },
        description: 'SCADA / HMI supervisory control',
      }),
      zoneRepo.create({
        organizationId,
        name: 'Operations (L3)',
        level: 3,
        policy: { allowedZones: [2] },
        description: 'Manufacturing operations and control',
      }),
    ]);

    // ── Devices ────────────────────────────────────────────────────────────────
    const plcId = uuidv4();
    const rtuId = uuidv4();

    await deviceRepo.save([
      deviceRepo.create({
        id: plcId,
        organizationId,
        name: 'plc-line1-01',
        protocol: 'modbus',
        vendor: 'Siemens',
        model: 'S7-1500',
        firmware: '2.9.4',
        ipAddress: '10.20.1.11',
        purdueLevel: 1,
        status: 'up',
        lastSeenAt: new Date(),
      }),
      deviceRepo.create({
        id: rtuId,
        organizationId,
        name: 'rtu-substation-02',
        protocol: 'dnp3',
        vendor: 'Schneider',
        model: 'SCADAPack 470',
        firmware: '8.16.2',
        ipAddress: '10.20.2.22',
        purdueLevel: 2,
        status: 'up',
        lastSeenAt: new Date(),
      }),
    ]);

    // ── Tags ───────────────────────────────────────────────────────────────────
    await tagRepo.save([
      tagRepo.create({
        organizationId,
        deviceId: plcId,
        tagName: 'motor_temp',
        address: '40001',
        dataType: 'float',
        unit: 'C',
        minValue: 0,
        maxValue: 120,
        lastValue: 68.4,
        lastQuality: 'good',
      }),
      tagRepo.create({
        organizationId,
        deviceId: plcId,
        tagName: 'line_pressure',
        address: '40002',
        dataType: 'float',
        unit: 'bar',
        minValue: 0,
        maxValue: 10,
        lastValue: 4.2,
        lastQuality: 'good',
      }),
      tagRepo.create({
        organizationId,
        deviceId: rtuId,
        tagName: 'bus_voltage',
        address: 'AI-0',
        dataType: 'float',
        unit: 'V',
        minValue: 0,
        maxValue: 500,
        lastValue: 231.7,
        lastQuality: 'good',
      }),
    ]);

    this.logSuccess('Seeded 2 OT devices, 3 tags, 4 Purdue zones');
  }
}
