import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';

import { NetworkProbeEntity } from '../entities/NetworkProbe.entity';
import { NetworkDeviceGroupEntity } from '../entities/NetworkDeviceGroup.entity';
import { NetworkSensorEntity } from '../entities/NetworkSensor.entity';
import { NetworkDeviceTemplateEntity } from '../entities/NetworkDeviceTemplate.entity';
import { NetworkDiscoveryJobEntity } from '../entities/NetworkDiscoveryJob.entity';

import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import { DeviceTemplateService } from '../../services/DeviceTemplateService';

import {
  INetworkInfrastructureRepository,
  ListInfraDevicesFilters,
  CreateSensorInput,
  UpdateSensorInput,
  SensorReadingsRange,
  CreateDiscoveryJobInput,
  ListDiscoveryJobsFilters,
  SubmitDiscoveryResultsInput,
  CreateDeviceTemplateInput,
  UpdateDeviceTemplateInput,
  RecordAvailabilityTransitionInput,
  DeviceSlaRange,
  GroupSlaRange,
} from '../../../domain/repositories/INetworkInfrastructureRepository';
import {
  ProbeTreeResponse,
  ProbeTreeGroupNode,
  ProbeTreeDeviceNode,
  HealthMapResponse,
  HealthMapDevice,
  InfraDeviceListResponse,
  InfraDeviceItem,
  DeviceTemplateListResponse,
  DeviceSensorsResponse,
  DeviceSensorItem,
  SensorReadingsResponse,
  SensorReadingPoint,
  DiscoveryCandidate,
  DiscoveryJobItem,
  DiscoveryJobDetail,
  DiscoveryJobListResponse,
  SubmitDiscoveryResultsResponse,
  DeviceSlaResponse,
  GroupSlaResponse,
  GroupSlaDeviceEntry,
} from '../../../presentation/dto/response.dto';

/** One availability-log row (status began at changed_at). */
interface AvailabilityRow {
  status: string;
  changed_at: Date;
}

/** Lightweight row shape read from the reused net-inventory network_devices table. */
interface DeviceRow {
  id: string;
  name: string;
  ip_address: string;
  hostname: string | null;
  type: string;
  vendor: string;
  model: string | null;
  status: string;
  last_seen_at: Date | null;
}

const DEVICE_QUERY_LIMIT = 500;

/** Default SLA uptime target (%) when the caller does not supply one. */
export const DEFAULT_SLA_TARGET = 99.9;

/** Max availability rows scanned per device per SLA window (safety bound). */
const AVAILABILITY_ROW_LIMIT = 10000;

/** Normalise the net-inventory device status vocabulary → up/degraded/down/unknown. */
function normalizeStatus(raw: string | null | undefined): string {
  switch ((raw ?? '').toLowerCase()) {
    case 'online':
    case 'up':
    case 'active':
      return 'up';
    case 'degraded':
    case 'warning':
      return 'degraded';
    case 'offline':
    case 'down':
    case 'error':
      return 'down';
    default:
      return 'unknown';
  }
}

/** Severity rank for rollup: higher = worse. */
const STATUS_RANK: Record<string, number> = { up: 0, unknown: 1, degraded: 2, down: 3 };

function worstStatus(statuses: string[]): string {
  if (statuses.length === 0) return 'unknown';
  return statuses.reduce((worst, s) =>
    (STATUS_RANK[s] ?? 1) > (STATUS_RANK[worst] ?? 1) ? s : worst,
  );
}

interface SensorAgg {
  deviceId: string;
  total: number;
  warnings: number;
  errors: number;
}

@Injectable()
export class NetworkInfrastructureRepository implements INetworkInfrastructureRepository {
  constructor(
    @InjectRepository(NetworkProbeEntity)
    private readonly probeRepo: Repository<NetworkProbeEntity>,
    @InjectRepository(NetworkDeviceGroupEntity)
    private readonly groupRepo: Repository<NetworkDeviceGroupEntity>,
    @InjectRepository(NetworkSensorEntity)
    private readonly sensorRepo: Repository<NetworkSensorEntity>,
    @InjectRepository(NetworkDeviceTemplateEntity)
    private readonly templateRepo: Repository<NetworkDeviceTemplateEntity>,
    @InjectRepository(NetworkDiscoveryJobEntity)
    private readonly discoveryRepo: Repository<NetworkDiscoveryJobEntity>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly clickHouseService: ClickHouseService,
    private readonly deviceTemplateService: DeviceTemplateService,
  ) {}

  /** Reads the reused net-inventory `network_devices` table (no cross-module entity coupling). */
  private async loadDevices(orgId: string): Promise<Map<string, DeviceRow>> {
    const rows: DeviceRow[] = await this.dataSource.query(
      `SELECT id, name, ip_address, hostname, type, vendor, model, status, last_seen_at
         FROM network_devices
        WHERE organization_id = $1 AND deleted_at IS NULL
        ORDER BY name ASC
        LIMIT ${DEVICE_QUERY_LIMIT}`,
      [orgId],
    );
    return new Map(rows.map((r) => [r.id, r]));
  }

  /** Per-device sensor aggregation (device_id → counts) scoped to org. */
  private async sensorStatusByDevice(orgId: string): Promise<Map<string, SensorAgg>> {
    const rows = await this.sensorRepo
      .createQueryBuilder('s')
      .select('s.device_id', 'deviceId')
      .addSelect('COUNT(*)', 'total')
      .addSelect("COUNT(*) FILTER (WHERE s.last_status = 'warning')", 'warnings')
      .addSelect("COUNT(*) FILTER (WHERE s.last_status = 'error')", 'errors')
      .where('s.organization_id = :orgId', { orgId })
      .andWhere('s.deleted_at IS NULL')
      .groupBy('s.device_id')
      .getRawMany<{ deviceId: string; total: string; warnings: string; errors: string }>();

    return new Map(
      rows.map((r) => [
        r.deviceId,
        {
          deviceId: r.deviceId,
          total: parseInt(r.total, 10),
          warnings: parseInt(r.warnings, 10),
          errors: parseInt(r.errors, 10),
        },
      ]),
    );
  }

  /** Effective device status: sensor-derived when the device has sensors, else the stored status. */
  private effectiveStatus(deviceId: string, deviceStatus: string, agg?: SensorAgg): string {
    if (agg && agg.total > 0) {
      if (agg.errors > 0) return 'down';
      if (agg.warnings > 0) return 'degraded';
      return 'up';
    }
    return normalizeStatus(deviceStatus);
  }

  async getProbeTree(organizationId: string): Promise<ProbeTreeResponse> {
    const [probes, groups, sensors, deviceMap, sensorAgg] = await Promise.all([
      this.probeRepo.find({ where: { organizationId }, order: { name: 'ASC' } }),
      this.groupRepo.find({ where: { organizationId }, order: { name: 'ASC' } }),
      this.sensorRepo.find({ where: { organizationId } }),
      this.loadDevices(organizationId),
      this.sensorStatusByDevice(organizationId),
    ]);

    const groupsByProbe = new Map<string, NetworkDeviceGroupEntity[]>();
    for (const g of groups) {
      const list = groupsByProbe.get(g.probeId) ?? [];
      list.push(g);
      groupsByProbe.set(g.probeId, list);
    }

    // group_id → (device_id → sensorCount)
    const groupDeviceSensorCounts = new Map<string, Map<string, number>>();
    for (const s of sensors) {
      if (!s.groupId) continue;
      const perDevice = groupDeviceSensorCounts.get(s.groupId) ?? new Map<string, number>();
      perDevice.set(s.deviceId, (perDevice.get(s.deviceId) ?? 0) + 1);
      groupDeviceSensorCounts.set(s.groupId, perDevice);
    }

    const probeNodes = probes.map((probe) => {
      const probeGroups = groupsByProbe.get(probe.id) ?? [];
      const groupNodes: ProbeTreeGroupNode[] = probeGroups.map((group) => {
        const perDevice = groupDeviceSensorCounts.get(group.id) ?? new Map<string, number>();
        const devices: ProbeTreeDeviceNode[] = [];
        for (const [deviceId, sensorCount] of perDevice.entries()) {
          const device = deviceMap.get(deviceId);
          if (!device) continue;
          devices.push({
            id: device.id,
            name: device.name,
            ip: device.ip_address,
            deviceType: device.type,
            status: this.effectiveStatus(deviceId, device.status, sensorAgg.get(deviceId)),
            sensorCount,
          });
        }
        devices.sort((a, b) => a.name.localeCompare(b.name));
        return {
          id: group.id,
          name: group.name,
          status: worstStatus(devices.map((d) => d.status)),
          deviceCount: devices.length,
          devices,
        };
      });

      return {
        id: probe.id,
        name: probe.name,
        status: normalizeStatus(probe.status),
        groups: groupNodes,
      };
    });

    return { probes: probeNodes };
  }

  async getHealthMap(organizationId: string): Promise<HealthMapResponse> {
    const [deviceMap, sensorAgg] = await Promise.all([
      this.loadDevices(organizationId),
      this.sensorStatusByDevice(organizationId),
    ]);

    const counters = { total: 0, up: 0, degraded: 0, down: 0, unknown: 0 };
    const devices: HealthMapDevice[] = [];

    for (const device of deviceMap.values()) {
      const agg = sensorAgg.get(device.id);
      const status = this.effectiveStatus(device.id, device.status, agg);
      counters.total += 1;
      counters[status as 'up' | 'degraded' | 'down' | 'unknown'] += 1;

      devices.push({
        id: device.id,
        name: device.name,
        ip: device.ip_address,
        deviceType: device.type,
        status,
        activeAlerts: agg ? agg.warnings + agg.errors : 0,
        uptimePct: status === 'down' ? 0 : 100,
      });
    }

    const healthPct = counters.total === 0
      ? 100
      : Math.round((counters.up / counters.total) * 1000) / 10;

    return {
      summary: { ...counters, healthPct },
      devices,
    };
  }

  async listDevices(filters: ListInfraDevicesFilters): Promise<InfraDeviceListResponse> {
    const conditions: string[] = ['organization_id = $1', 'deleted_at IS NULL'];
    const params: unknown[] = [filters.organizationId];

    if (filters.deviceType) {
      params.push(filters.deviceType);
      conditions.push(`type = $${params.length}`);
    }
    if (filters.vendor) {
      params.push(filters.vendor);
      conditions.push(`vendor = $${params.length}`);
    }
    if (filters.status) {
      // status filter maps normalized value back to stored vocabulary loosely via ILIKE on raw
      params.push(filters.status);
      conditions.push(`status = $${params.length}`);
    }
    if (filters.search) {
      params.push(`%${filters.search}%`);
      const p = params.length;
      conditions.push(`(name ILIKE $${p} OR ip_address ILIKE $${p} OR hostname ILIKE $${p})`);
    }

    const where = conditions.join(' AND ');
    const limit = Math.min(filters.limit ?? 20, 200);
    const offset = Math.max(filters.offset ?? 0, 0);

    const countRows: Array<{ count: string }> = await this.dataSource.query(
      `SELECT COUNT(*)::text AS count FROM network_devices WHERE ${where}`,
      params,
    );
    const total = parseInt(countRows[0]?.count ?? '0', 10);

    const rows: DeviceRow[] = await this.dataSource.query(
      `SELECT id, name, ip_address, hostname, type, vendor, model, status, last_seen_at
         FROM network_devices
        WHERE ${where}
        ORDER BY name ASC
        LIMIT ${limit} OFFSET ${offset}`,
      params,
    );

    const items: InfraDeviceItem[] = rows.map((r) => ({
      id: r.id,
      name: r.name,
      ip: r.ip_address,
      hostname: r.hostname ?? undefined,
      deviceType: r.type,
      vendor: r.vendor,
      model: r.model ?? undefined,
      status: normalizeStatus(r.status),
      lastSeenAt: r.last_seen_at ?? undefined,
    }));

    return { items, total };
  }

  async listDeviceTemplates(organizationId: string): Promise<DeviceTemplateListResponse> {
    const templates = await this.templateRepo
      .createQueryBuilder('t')
      .where('t.deleted_at IS NULL')
      .andWhere('(t.is_builtin = true OR t.organization_id = :orgId)', { orgId: organizationId })
      .orderBy('t.vendor', 'ASC')
      .addOrderBy('t.name', 'ASC')
      .getMany();

    return {
      items: templates.map((t) => ({
        id: t.id,
        vendor: t.vendor,
        modelPattern: t.modelPattern,
        name: t.name,
        sensorBundle: Array.isArray(t.sensorBundle) ? t.sensorBundle : [],
      })),
    };
  }

  // ── Sensor CRUD + time-series (Wave 2) ─────────────────────────────────────

  async listDeviceSensors(
    organizationId: string,
    deviceId: string,
  ): Promise<DeviceSensorsResponse> {
    const sensors = await this.sensorRepo.find({
      where: { organizationId, deviceId },
      order: { name: 'ASC' },
    });

    const items: DeviceSensorItem[] = sensors.map((s) => ({
      id: s.id,
      deviceId: s.deviceId,
      name: s.name,
      sensorType: s.sensorType,
      protocol: s.protocol,
      pollingInterval: s.pollingInterval,
      lastValue: s.lastValue ?? undefined,
      lastStatus: s.lastStatus,
      lastError: s.lastError ?? undefined,
      warningThreshold: s.warningThreshold ?? undefined,
      errorThreshold: s.errorThreshold ?? undefined,
      thresholdDirection: s.thresholdDirection ?? undefined,
    }));

    return { items };
  }

  async createSensor(input: CreateSensorInput): Promise<{ id: string }> {
    const entity = this.sensorRepo.create({
      organizationId: input.organizationId,
      workspaceId: input.workspaceId,
      deviceId: input.deviceId,
      probeId: input.probeId,
      groupId: input.groupId,
      name: input.name,
      sensorType: input.sensorType,
      protocol: input.protocol,
      pollingInterval: input.pollingInterval ?? 60,
      lastStatus: 'none',
      warningThreshold: input.warningThreshold,
      errorThreshold: input.errorThreshold,
      thresholdDirection: input.thresholdDirection,
    });
    const saved = await this.sensorRepo.save(entity);
    return { id: saved.id };
  }

  async updateSensor(
    id: string,
    organizationId: string,
    patch: UpdateSensorInput,
  ): Promise<{ id: string } | null> {
    const sensor = await this.sensorRepo.findOne({ where: { id, organizationId } });
    if (!sensor) return null;

    if (patch.name !== undefined) sensor.name = patch.name;
    if (patch.pollingInterval !== undefined) sensor.pollingInterval = patch.pollingInterval;
    if (patch.warningThreshold !== undefined) {
      sensor.warningThreshold = patch.warningThreshold ?? undefined;
    }
    if (patch.errorThreshold !== undefined) {
      sensor.errorThreshold = patch.errorThreshold ?? undefined;
    }
    if (patch.thresholdDirection !== undefined) {
      sensor.thresholdDirection = patch.thresholdDirection ?? undefined;
    }

    await this.sensorRepo.save(sensor);
    return { id: sensor.id };
  }

  async deleteSensor(id: string, organizationId: string): Promise<boolean> {
    const sensor = await this.sensorRepo.findOne({ where: { id, organizationId } });
    if (!sensor) return false;
    await this.sensorRepo.softDelete({ id, organizationId });
    return true;
  }

  /**
   * Range-routed sensor time-series. Raw ≤6h, _1m ≤48h, _1h ≤30d, else _1d.
   * Rollup views are AggregatingMergeTree, so avg_value is read via avgMerge.
   * All datetime params use parseDateTime64BestEffort — never raw ISO strings.
   */
  async getSensorReadings(range: SensorReadingsRange): Promise<SensorReadingsResponse> {
    const db = this.clickHouseService.getDatabase();
    const spanMs = new Date(range.to).getTime() - new Date(range.from).getTime();
    const hours = spanMs / 3_600_000;

    let sql: string;
    if (hours <= 6) {
      sql = `
        SELECT toString(timestamp) AS timestamp, value
          FROM ${db}.network_sensor_readings
         WHERE organization_id = {orgId:String}
           AND sensor_id = {sensorId:String}
           AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
           AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
         ORDER BY timestamp ASC
         LIMIT 5000`;
    } else if (hours <= 48) {
      sql = `
        SELECT toString(minute) AS timestamp, avgMerge(avg_value) AS value
          FROM ${db}.network_sensor_readings_1m
         WHERE organization_id = {orgId:String}
           AND sensor_id = {sensorId:String}
           AND minute >= parseDateTime64BestEffort({from:String}, 3)
           AND minute <= parseDateTime64BestEffort({to:String}, 3)
         GROUP BY minute
         ORDER BY minute ASC
         LIMIT 5000`;
    } else if (hours <= 720) {
      sql = `
        SELECT toString(hour) AS timestamp, avgMerge(avg_value) AS value
          FROM ${db}.network_sensor_readings_1h
         WHERE organization_id = {orgId:String}
           AND sensor_id = {sensorId:String}
           AND hour >= parseDateTime64BestEffort({from:String}, 3)
           AND hour <= parseDateTime64BestEffort({to:String}, 3)
         GROUP BY hour
         ORDER BY hour ASC
         LIMIT 5000`;
    } else {
      sql = `
        SELECT toString(day) AS timestamp, avgMerge(avg_value) AS value
          FROM ${db}.network_sensor_readings_1d
         WHERE organization_id = {orgId:String}
           AND sensor_id = {sensorId:String}
           AND day >= parseDateTime64BestEffort({from:String}, 3)
           AND day <= parseDateTime64BestEffort({to:String}, 3)
         GROUP BY day
         ORDER BY day ASC
         LIMIT 5000`;
    }

    try {
      const result = await this.clickHouseService.getClient().query({
        query: sql,
        query_params: {
          orgId: range.organizationId,
          sensorId: range.sensorId,
          from: range.from,
          to: range.to,
        },
        format: 'JSONEachRow',
      });
      const rows = await result.json<{ timestamp: string; value: number | string }>();
      const points: SensorReadingPoint[] = rows.map((r) => ({
        timestamp: r.timestamp,
        value: typeof r.value === 'string' ? parseFloat(r.value) : r.value,
      }));
      return { points };
    } catch {
      return { points: [] };
    }
  }

  // ── Auto-Discovery (Wave 3) ────────────────────────────────────────────────

  private toDiscoveryJobItem(job: NetworkDiscoveryJobEntity): DiscoveryJobItem {
    return {
      id: job.id,
      probeId: job.probeId,
      cidrRange: job.cidrRange,
      protocols: Array.isArray(job.protocols) ? job.protocols : [],
      status: job.status,
      autoRegister: job.autoRegister,
      hostsScanned: job.hostsScanned,
      hostsFound: job.hostsFound,
      devicesCreated: job.devicesCreated,
      startedAt: job.startedAt ?? undefined,
      completedAt: job.completedAt ?? undefined,
      error: job.error ?? undefined,
      createdAt: job.createdAt,
    };
  }

  async createDiscoveryJob(input: CreateDiscoveryJobInput): Promise<DiscoveryJobItem> {
    const entity = this.discoveryRepo.create({
      organizationId: input.organizationId,
      workspaceId: input.workspaceId,
      probeId: input.probeId,
      cidrRange: input.cidrRange,
      protocols: input.protocols,
      autoRegister: input.autoRegister ?? false,
      candidates: [],
      status: 'pending',
      hostsScanned: 0,
      hostsFound: 0,
      devicesCreated: 0,
    });
    const saved = await this.discoveryRepo.save(entity);
    return this.toDiscoveryJobItem(saved);
  }

  async listDiscoveryJobs(
    filters: ListDiscoveryJobsFilters,
  ): Promise<DiscoveryJobListResponse> {
    const limit = Math.min(filters.limit ?? 20, 200);
    const offset = Math.max(filters.offset ?? 0, 0);

    const qb = this.discoveryRepo
      .createQueryBuilder('j')
      .where('j.organization_id = :orgId', { orgId: filters.organizationId })
      .andWhere('j.deleted_at IS NULL');

    if (filters.status) {
      qb.andWhere('j.status = :status', { status: filters.status });
    }

    const total = await qb.getCount();
    const jobs = await qb
      .orderBy('j.created_at', 'DESC')
      .take(limit)
      .skip(offset)
      .getMany();

    return { items: jobs.map((j) => this.toDiscoveryJobItem(j)), total };
  }

  async getDiscoveryJob(
    organizationId: string,
    id: string,
  ): Promise<DiscoveryJobDetail | null> {
    const job = await this.discoveryRepo.findOne({
      where: { id, organizationId },
    });
    if (!job) return null;
    return {
      ...this.toDiscoveryJobItem(job),
      candidates: Array.isArray(job.candidates)
        ? (job.candidates as DiscoveryCandidate[])
        : [],
    };
  }

  async submitDiscoveryResults(
    organizationId: string,
    jobId: string,
    input: SubmitDiscoveryResultsInput,
  ): Promise<SubmitDiscoveryResultsResponse | null> {
    const job = await this.discoveryRepo.findOne({
      where: { id: jobId, organizationId },
    });
    if (!job) return null;

    const incoming = Array.isArray(input.candidates) ? input.candidates : [];

    // ── (a) Dedup against existing net-inventory devices (ip OR hostname). ────
    const ips = incoming.map((c) => c.ip).filter((v): v is string => !!v);
    const hostnames = incoming
      .map((c) => c.hostname)
      .filter((v): v is string => !!v);

    const existingIps = new Set<string>();
    const existingHostnames = new Set<string>();
    if (ips.length > 0 || hostnames.length > 0) {
      const rows: Array<{ ip_address: string | null; hostname: string | null }> =
        await this.dataSource.query(
          `SELECT ip_address, hostname
             FROM network_devices
            WHERE organization_id = $1
              AND deleted_at IS NULL
              AND (ip_address = ANY($2::text[]) OR hostname = ANY($3::text[]))`,
          [organizationId, ips, hostnames],
        );
      for (const r of rows) {
        if (r.ip_address) existingIps.add(r.ip_address);
        if (r.hostname) existingHostnames.add(r.hostname);
      }
    }

    // ── (b) Register 'new' candidates + apply matching templates. ────────────
    // Track within-batch dedup so duplicated candidates don't double-insert or
    // collide on the (organization_id, name) uniqueness constraint.
    const batchIps = new Set<string>();
    const batchNames = new Set<string>();
    let devicesCreated = 0;

    const resultCandidates: DiscoveryCandidate[] = [];

    for (const c of incoming) {
      const isExisting =
        (!!c.ip && existingIps.has(c.ip)) ||
        (!!c.hostname && existingHostnames.has(c.hostname));
      const dedupStatus: 'existing' | 'new' = isExisting ? 'existing' : 'new';
      const enriched: DiscoveryCandidate = { ...c, dedupStatus };

      if (dedupStatus === 'new' && job.autoRegister) {
        const name = (c.hostname ?? c.ip ?? '').trim();
        const alreadyInBatch =
          (!!c.ip && batchIps.has(c.ip)) || (!!name && batchNames.has(name));

        if (name && !alreadyInBatch) {
          const created = await this.registerDevice(organizationId, c, name);
          if (created) {
            devicesCreated += 1;
            enriched.deviceId = created;
            if (c.ip) batchIps.add(c.ip);
            batchNames.add(name);

            const sensorsApplied =
              await this.deviceTemplateService.applyMatchingTemplate(
                organizationId,
                {
                  deviceId: created,
                  probeId: job.probeId,
                  vendor: c.vendor,
                  model: c.model,
                  sysObjectId: c.sysObjectId,
                  sysDescr: c.sysDescr,
                },
              );
            enriched.sensorsApplied = sensorsApplied;
          }
        }
      }

      resultCandidates.push(enriched);
    }

    // ── (c/d) Persist candidates + counters, mark completed. ─────────────────
    job.candidates = resultCandidates;
    job.hostsScanned = input.hostsScanned ?? 0;
    job.hostsFound = incoming.length;
    job.devicesCreated = devicesCreated;
    job.status = 'completed';
    job.completedAt = new Date();
    if (!job.startedAt) job.startedAt = new Date();
    await this.discoveryRepo.save(job);

    return { devicesCreated, candidates: resultCandidates };
  }

  /** Insert a discovered host into the reused net-inventory network_devices table. */
  private async registerDevice(
    organizationId: string,
    candidate: DiscoveryCandidate,
    name: string,
  ): Promise<string | null> {
    const rows: Array<{ id: string }> = await this.dataSource.query(
      `INSERT INTO network_devices
         (name, type, vendor, model, ip_address, hostname, status, organization_id)
       VALUES ($1, $2, $3, $4, $5, $6, 'unknown', $7)
       ON CONFLICT (organization_id, name) DO NOTHING
       RETURNING id`,
      [
        name,
        candidate.deviceType ?? 'unknown',
        candidate.vendor ?? 'unknown',
        candidate.model ?? null,
        candidate.ip ?? '',
        candidate.hostname ?? null,
        organizationId,
      ],
    );
    return rows[0]?.id ?? null;
  }

  // ── SLA / Availability (Wave 4) ────────────────────────────────────────────

  /**
   * Record a device availability-state transition. Closes the previous open row
   * (fills its duration_seconds = now − its changed_at), then inserts the new
   * row with previous_status. Parameterized + org-scoped.
   */
  async recordAvailabilityTransition(
    input: RecordAvailabilityTransitionInput,
  ): Promise<void> {
    const prev: Array<{ id: string; status: string; duration_seconds: number | null }> =
      await this.dataSource.query(
        `SELECT id, status, duration_seconds
           FROM network_device_availability
          WHERE organization_id = $1 AND device_id = $2
          ORDER BY changed_at DESC
          LIMIT 1`,
        [input.organizationId, input.deviceId],
      );

    const previousStatus = prev[0]?.status ?? null;

    // No-op guard: don't log a transition into the same state we're already in.
    if (previousStatus === input.status) return;

    if (prev[0] && prev[0].duration_seconds === null) {
      await this.dataSource.query(
        `UPDATE network_device_availability
            SET duration_seconds = GREATEST(0, EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - changed_at))::int)
          WHERE id = $1 AND duration_seconds IS NULL`,
        [prev[0].id],
      );
    }

    await this.dataSource.query(
      `INSERT INTO network_device_availability
         (organization_id, workspace_id, device_id, status, changed_at, previous_status)
       VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP, $5)`,
      [
        input.organizationId,
        input.workspaceId ?? null,
        input.deviceId,
        input.status,
        previousStatus,
      ],
    );
  }

  /**
   * Fetch the availability rows relevant to [from,to] for one device: every row
   * with changed_at ≤ to (ordered ASC). This includes the row active AT window
   * start (its changed_at may be < from), so boundary intervals can be clamped.
   */
  private async loadAvailabilityRows(
    organizationId: string,
    deviceId: string,
    to: Date,
  ): Promise<AvailabilityRow[]> {
    const rows: Array<{ status: string; changed_at: Date }> = await this.dataSource.query(
      `SELECT status, changed_at
         FROM network_device_availability
        WHERE organization_id = $1
          AND device_id = $2
          AND changed_at <= $3
        ORDER BY changed_at ASC
        LIMIT ${AVAILABILITY_ROW_LIMIT}`,
      [organizationId, deviceId, to],
    );
    return rows.map((r) => ({ status: r.status, changed_at: new Date(r.changed_at) }));
  }

  /**
   * Pure SLA math for a single device over [from,to].
   *
   * Each row's interval runs [changed_at_i, changed_at_{i+1}); the last (open)
   * row runs to `to`. Every interval is CLAMPED to the window
   * (s = max(start,from), e = min(end,to)) so the state open at the window start
   * only contributes its in-window portion, and the open tail is bounded by to.
   *
   *   downtimeSeconds = Σ clamped duration where status = 'down'
   *   uptimeSeconds   = windowSeconds − downtimeSeconds
   *   uptimePct       = uptime / (uptime + downtime) * 100   (= uptime/window*100)
   *   incidentCount   = rows with status 'down' AND changed_at within [from,to]
   *   mttrSeconds     = mean clamped duration of the 'down' intervals
   */
  private computeDeviceSla(
    rows: AvailabilityRow[],
    from: Date,
    to: Date,
    slaTarget: number,
  ): DeviceSlaResponse {
    const fromMs = from.getTime();
    const toMs = to.getTime();
    const windowSeconds = Math.max(0, (toMs - fromMs) / 1000);

    let downtimeSeconds = 0;
    let downIntervalCount = 0;
    let incidentCount = 0;

    for (let i = 0; i < rows.length; i += 1) {
      const startMs = rows[i].changed_at.getTime();
      const endMs = i + 1 < rows.length ? rows[i + 1].changed_at.getTime() : toMs;

      // Count incidents: a transition INTO 'down' whose changed_at lands in-window.
      if (rows[i].status === 'down' && startMs >= fromMs && startMs <= toMs) {
        incidentCount += 1;
      }

      // Clamp the interval to the window.
      const s = Math.max(startMs, fromMs);
      const e = Math.min(endMs, toMs);
      if (e <= s) continue;

      if (rows[i].status === 'down') {
        downtimeSeconds += (e - s) / 1000;
        downIntervalCount += 1;
      }
    }

    downtimeSeconds = Math.min(downtimeSeconds, windowSeconds);
    const uptimeSeconds = Math.max(0, windowSeconds - downtimeSeconds);
    const denom = uptimeSeconds + downtimeSeconds;
    const uptimePct = denom > 0 ? Math.round((uptimeSeconds / denom) * 1000) / 10 : 100;
    const mttrSeconds =
      downIntervalCount > 0 ? Math.round(downtimeSeconds / downIntervalCount) : 0;

    return {
      uptimeSeconds: Math.round(uptimeSeconds),
      downtimeSeconds: Math.round(downtimeSeconds),
      uptimePct,
      incidentCount,
      mttrSeconds,
      slaTarget,
      breached: uptimePct < slaTarget,
      windowFrom: from.toISOString(),
      windowTo: to.toISOString(),
    };
  }

  async getDeviceSla(range: DeviceSlaRange): Promise<DeviceSlaResponse> {
    const from = new Date(range.from);
    const to = new Date(range.to);
    const rows = await this.loadAvailabilityRows(range.organizationId, range.deviceId, to);
    return this.computeDeviceSla(rows, from, to, range.slaTarget);
  }

  /** Device set for a group = distinct device_id of the group's live sensors. */
  private async deviceIdsForGroup(
    organizationId: string,
    groupId: string,
  ): Promise<string[]> {
    const rows: Array<{ device_id: string }> = await this.dataSource.query(
      `SELECT DISTINCT device_id
         FROM network_sensors
        WHERE organization_id = $1
          AND group_id = $2
          AND deleted_at IS NULL`,
      [organizationId, groupId],
    );
    return rows.map((r) => r.device_id);
  }

  async getGroupSla(range: GroupSlaRange): Promise<GroupSlaResponse> {
    const from = new Date(range.from);
    const to = new Date(range.to);
    const deviceIds = await this.deviceIdsForGroup(range.organizationId, range.groupId);

    const devices: GroupSlaDeviceEntry[] = [];
    let totalDowntimeSeconds = 0;
    let uptimeSum = 0;
    let worstUptimePct = deviceIds.length > 0 ? 100 : 0;
    let breachedDeviceCount = 0;

    for (const deviceId of deviceIds) {
      const rows = await this.loadAvailabilityRows(range.organizationId, deviceId, to);
      const sla = this.computeDeviceSla(rows, from, to, range.slaTarget);
      totalDowntimeSeconds += sla.downtimeSeconds;
      uptimeSum += sla.uptimePct;
      worstUptimePct = Math.min(worstUptimePct, sla.uptimePct);
      if (sla.breached) breachedDeviceCount += 1;
      devices.push({ deviceId, uptimePct: sla.uptimePct, breached: sla.breached });
    }

    const deviceCount = deviceIds.length;
    const avgUptimePct =
      deviceCount > 0 ? Math.round((uptimeSum / deviceCount) * 10) / 10 : 100;

    return {
      deviceCount,
      avgUptimePct,
      worstUptimePct: deviceCount > 0 ? worstUptimePct : 100,
      totalDowntimeSeconds: Math.round(totalDowntimeSeconds),
      breachedDeviceCount,
      slaTarget: range.slaTarget,
      devices,
    };
  }

  // ── Device Templates (Wave 3 CRUD) ─────────────────────────────────────────

  async createDeviceTemplate(
    input: CreateDeviceTemplateInput,
  ): Promise<{ id: string }> {
    const entity = this.templateRepo.create({
      organizationId: input.organizationId,
      vendor: input.vendor,
      modelPattern: input.modelPattern,
      name: input.name,
      sensorBundle: input.sensorBundle,
      isBuiltin: false,
    });
    const saved = await this.templateRepo.save(entity);
    return { id: saved.id };
  }

  async updateDeviceTemplate(
    id: string,
    organizationId: string,
    patch: UpdateDeviceTemplateInput,
  ): Promise<{ id: string } | null> {
    // Only org-owned templates are editable — builtin templates are read-only.
    const template = await this.templateRepo.findOne({
      where: { id, organizationId },
    });
    if (!template) return null;

    if (patch.vendor !== undefined) template.vendor = patch.vendor;
    if (patch.modelPattern !== undefined) template.modelPattern = patch.modelPattern;
    if (patch.name !== undefined) template.name = patch.name;
    if (patch.sensorBundle !== undefined) template.sensorBundle = patch.sensorBundle;

    await this.templateRepo.save(template);
    return { id: template.id };
  }

  async deleteDeviceTemplate(
    id: string,
    organizationId: string,
  ): Promise<boolean> {
    const template = await this.templateRepo.findOne({
      where: { id, organizationId },
    });
    if (!template) return false;
    await this.templateRepo.softDelete({ id, organizationId });
    return true;
  }
}
