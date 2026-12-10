import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Brackets } from 'typeorm';

import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import { OtDeviceEntity } from '../entities/OtDevice.entity';
import { OtTagEntity } from '../entities/OtTag.entity';
import { OtAssetEntity } from '../entities/OtAsset.entity';
import { OtPurdueZoneEntity } from '../entities/OtPurdueZone.entity';
import {
  IOtRepository,
  ListDevicesQuery,
  ListAssetsQuery,
  ListTagsQuery,
  GetTagValuesQuery,
  ListAlarmsQuery,
  OtOverview,
  OtDeviceItem,
  OtAssetItem,
  OtTagItem,
  OtTagValuePoint,
  OtAlarmItem,
  OtPurdueZonesResult,
  OtPurdueZoneItem,
  OtPurdueZoneLink,
  OtDeviceStatus,
  OtTagQuality,
} from '../../../domain/repositories/IOtRepository';

/**
 * OT repository — reads device/tag/asset/zone state from PostgreSQL and tag
 * telemetry / alarms from ClickHouse. All operations are org-scoped. ClickHouse
 * failures are logged and degrade to empty results (reads must not 500).
 */
@Injectable()
export class OtRepository implements IOtRepository {
  private readonly logger = new Logger(OtRepository.name);

  constructor(
    @InjectRepository(OtDeviceEntity)
    private readonly deviceRepo: Repository<OtDeviceEntity>,
    @InjectRepository(OtTagEntity)
    private readonly tagRepo: Repository<OtTagEntity>,
    @InjectRepository(OtAssetEntity)
    private readonly assetRepo: Repository<OtAssetEntity>,
    @InjectRepository(OtPurdueZoneEntity)
    private readonly zoneRepo: Repository<OtPurdueZoneEntity>,
    private readonly clickHouseService: ClickHouseService,
  ) {}

  // ── Devices ─────────────────────────────────────────────────────────────────
  private toDeviceItem(d: OtDeviceEntity): OtDeviceItem {
    return {
      id: d.id,
      name: d.name,
      protocol: d.protocol,
      vendor: d.vendor,
      model: d.model,
      ipAddress: d.ipAddress,
      purdueLevel: d.purdueLevel,
      status: (d.status as OtDeviceStatus) ?? 'unknown',
      lastSeenAt: d.lastSeenAt ? d.lastSeenAt.toISOString() : undefined,
    };
  }

  async listDevices(
    query: ListDevicesQuery,
  ): Promise<{ items: OtDeviceItem[]; total: number }> {
    const qb = this.deviceRepo
      .createQueryBuilder('d')
      .where('d.organization_id = :orgId', { orgId: query.organizationId });

    if (query.protocol) qb.andWhere('d.protocol = :protocol', { protocol: query.protocol });
    if (query.status) qb.andWhere('d.status = :status', { status: query.status });
    if (query.purdueLevel !== undefined) {
      qb.andWhere('d.purdue_level = :level', { level: query.purdueLevel });
    }
    if (query.search) {
      qb.andWhere(
        new Brackets((w) => {
          w.where('d.name ILIKE :s', { s: `%${query.search}%` }).orWhere(
            'd.ip_address ILIKE :s',
            { s: `%${query.search}%` },
          );
        }),
      );
    }

    qb.orderBy('d.name', 'ASC').skip(query.offset).take(query.limit);
    const [rows, total] = await qb.getManyAndCount();
    return { items: rows.map((r) => this.toDeviceItem(r)), total };
  }

  // ── Assets ──────────────────────────────────────────────────────────────────
  private toAssetItem(a: OtAssetEntity): OtAssetItem {
    return {
      id: a.id,
      deviceId: a.deviceId,
      ipAddress: a.ipAddress,
      vendor: a.vendor,
      model: a.model,
      firmware: a.firmware,
      protocol: a.protocol,
      discoveredVia: a.discoveredVia,
      firstSeenAt: a.firstSeenAt ? a.firstSeenAt.toISOString() : undefined,
      lastSeenAt: a.lastSeenAt ? a.lastSeenAt.toISOString() : undefined,
    };
  }

  async listAssets(
    query: ListAssetsQuery,
  ): Promise<{ items: OtAssetItem[]; total: number }> {
    const qb = this.assetRepo
      .createQueryBuilder('a')
      .where('a.organization_id = :orgId', { orgId: query.organizationId });

    if (query.vendor) qb.andWhere('a.vendor = :vendor', { vendor: query.vendor });
    if (query.protocol) qb.andWhere('a.protocol = :protocol', { protocol: query.protocol });
    if (query.search) {
      qb.andWhere(
        new Brackets((w) => {
          w.where('a.ip_address ILIKE :s', { s: `%${query.search}%` })
            .orWhere('a.vendor ILIKE :s', { s: `%${query.search}%` })
            .orWhere('a.model ILIKE :s', { s: `%${query.search}%` });
        }),
      );
    }

    qb.orderBy('a.last_seen_at', 'DESC').skip(query.offset).take(query.limit);
    const [rows, total] = await qb.getManyAndCount();
    return { items: rows.map((r) => this.toAssetItem(r)), total };
  }

  // ── Tags ────────────────────────────────────────────────────────────────────
  private toTagItem(t: OtTagEntity): OtTagItem {
    return {
      id: t.id,
      deviceId: t.deviceId,
      tagName: t.tagName,
      address: t.address,
      dataType: t.dataType,
      unit: t.unit,
      lastValue: t.lastValue !== null && t.lastValue !== undefined ? Number(t.lastValue) : undefined,
      lastQuality: (t.lastQuality as OtTagQuality) ?? 'good',
      updatedAt: t.updatedAt ? t.updatedAt.toISOString() : undefined,
    };
  }

  async listTags(
    query: ListTagsQuery,
  ): Promise<{ items: OtTagItem[]; total: number }> {
    const qb = this.tagRepo
      .createQueryBuilder('t')
      .where('t.organization_id = :orgId', { orgId: query.organizationId });

    if (query.deviceId) qb.andWhere('t.device_id = :deviceId', { deviceId: query.deviceId });
    if (query.quality) qb.andWhere('t.last_quality = :quality', { quality: query.quality });
    if (query.search) {
      qb.andWhere(
        new Brackets((w) => {
          w.where('t.tag_name ILIKE :s', { s: `%${query.search}%` }).orWhere(
            't.address ILIKE :s',
            { s: `%${query.search}%` },
          );
        }),
      );
    }

    qb.orderBy('t.tag_name', 'ASC').skip(query.offset).take(query.limit);
    const [rows, total] = await qb.getManyAndCount();
    return { items: rows.map((r) => this.toTagItem(r)), total };
  }

  // ── Tag values (ClickHouse, range-routed raw / _1m / _1h) ────────────────────
  async getTagValues(
    query: GetTagValuesQuery,
  ): Promise<{ points: OtTagValuePoint[] }> {
    const db = this.clickHouseService.getDatabase();

    const toTime = query.to ? new Date(query.to) : new Date();
    const fromTime = query.from
      ? new Date(query.from)
      : new Date(toTime.getTime() - 60 * 60 * 1000); // default last 1h
    const spanMs = toTime.getTime() - fromTime.getTime();

    const HOUR = 3_600_000;
    const DAY = 24 * HOUR;

    // Range-route: raw ≤ 6h, 1-minute rollup ≤ 7d, else 1-hour rollup.
    let sql: string;
    if (spanMs <= 6 * HOUR) {
      sql = `
        SELECT
          formatDateTime(timestamp, '%Y-%m-%d %H:%M:%S') AS ts,
          value AS value,
          quality AS quality
        FROM ${db}.db_ot_tag_values
        WHERE organization_id = {orgId:String}
          AND tag_id = {tagId:String}
          AND timestamp >= parseDateTime64BestEffort({from:String}, 3)
          AND timestamp <= parseDateTime64BestEffort({to:String}, 3)
        ORDER BY timestamp ASC
        LIMIT 5000
      `;
    } else if (spanMs <= 7 * DAY) {
      sql = `
        SELECT
          formatDateTime(minute, '%Y-%m-%d %H:%M:%S') AS ts,
          avgMerge(avg_value) AS value,
          'good' AS quality
        FROM ${db}.db_ot_tag_values_1m
        WHERE organization_id = {orgId:String}
          AND tag_id = {tagId:String}
          AND minute >= parseDateTime64BestEffort({from:String}, 3)
          AND minute <= parseDateTime64BestEffort({to:String}, 3)
        GROUP BY minute
        ORDER BY minute ASC
        LIMIT 5000
      `;
    } else {
      sql = `
        SELECT
          formatDateTime(hour, '%Y-%m-%d %H:%M:%S') AS ts,
          avgMerge(avg_value) AS value,
          'good' AS quality
        FROM ${db}.db_ot_tag_values_1h
        WHERE organization_id = {orgId:String}
          AND tag_id = {tagId:String}
          AND hour >= parseDateTime64BestEffort({from:String}, 3)
          AND hour <= parseDateTime64BestEffort({to:String}, 3)
        GROUP BY hour
        ORDER BY hour ASC
        LIMIT 5000
      `;
    }

    const params = {
      orgId: query.organizationId,
      tagId: query.tagId,
      from: fromTime.toISOString(),
      to: toTime.toISOString(),
    };

    try {
      const result = await this.clickHouseService.getClient().query({
        query: sql,
        query_params: params,
        format: 'JSONEachRow',
      });
      const rows = await result.json<any>();
      const points: OtTagValuePoint[] = rows.map((r: any) => ({
        timestamp: r.ts,
        value: Number(r.value ?? 0),
        quality: r.quality ?? 'good',
      }));
      return { points };
    } catch (err: any) {
      this.logger.error(`getTagValues failed: ${err?.message}`);
      return { points: [] };
    }
  }

  // ── Alarms (ClickHouse) ──────────────────────────────────────────────────────
  async listAlarms(
    query: ListAlarmsQuery,
  ): Promise<{ items: OtAlarmItem[]; total: number }> {
    const db = this.clickHouseService.getDatabase();
    const table = `${db}.db_ot_alarms`;

    const conditions: string[] = ['organization_id = {orgId:String}'];
    const params: Record<string, string | number> = { orgId: query.organizationId };

    if (query.from) {
      conditions.push('timestamp >= parseDateTime64BestEffort({from:String}, 3)');
      params.from = query.from;
    }
    if (query.to) {
      conditions.push('timestamp <= parseDateTime64BestEffort({to:String}, 3)');
      params.to = query.to;
    }
    if (query.severity !== undefined) {
      conditions.push('severity >= {severity:UInt8}');
      params.severity = query.severity;
    }
    if (query.deviceId) {
      conditions.push('device_id = {deviceId:String}');
      params.deviceId = query.deviceId;
    }
    if (query.state) {
      conditions.push('state = {state:String}');
      params.state = query.state;
    }

    const where = conditions.join(' AND ');
    const listParams = { ...params, qLimit: query.limit, qOffset: query.offset };

    try {
      const client = this.clickHouseService.getClient();

      const countResult = await client.query({
        query: `SELECT count() AS total FROM ${table} WHERE ${where}`,
        query_params: params,
        format: 'JSONEachRow',
      });
      const countRows = await countResult.json<{ total: string | number }>();
      const total = countRows.length ? Number(countRows[0].total) : 0;

      const result = await client.query({
        query: `
          SELECT
            formatDateTime(timestamp, '%Y-%m-%d %H:%M:%S') AS timestamp,
            organization_id, device_id, device_name, severity, alarm_type,
            tag_name, message, state, purdue_level, repeat_count
          FROM ${table}
          WHERE ${where}
          ORDER BY timestamp DESC
          LIMIT {qLimit:UInt32} OFFSET {qOffset:UInt32}
        `,
        query_params: listParams,
        format: 'JSONEachRow',
      });
      const rows = await result.json<any>();
      const items: OtAlarmItem[] = rows.map((r: any) => ({
        timestamp: r.timestamp,
        organizationId: r.organization_id,
        deviceId: r.device_id,
        deviceName: r.device_name,
        severity: Number(r.severity),
        alarmType: r.alarm_type,
        tagName: r.tag_name,
        message: r.message,
        state: r.state,
        purdueLevel: Number(r.purdue_level),
        repeatCount: Number(r.repeat_count ?? 1),
      }));
      return { items, total };
    } catch (err: any) {
      this.logger.error(`listAlarms failed: ${err?.message}`);
      return { items: [], total: 0 };
    }
  }

  // ── Overview ──────────────────────────────────────────────────────────────────
  async getOverview(organizationId: string): Promise<OtOverview> {
    const [devices, assets, tags, purdueZones, badQualityTags] = await Promise.all([
      this.deviceRepo.count({ where: { organizationId } }),
      this.assetRepo.count({ where: { organizationId } }),
      this.tagRepo.count({ where: { organizationId } }),
      this.zoneRepo.count({ where: { organizationId } }),
      this.tagRepo.count({ where: { organizationId, lastQuality: 'bad' } }),
    ]);

    const byLevelRows = await this.deviceRepo
      .createQueryBuilder('d')
      .select('d.purdue_level', 'level')
      .addSelect('COUNT(*)', 'count')
      .where('d.organization_id = :orgId', { orgId: organizationId })
      .groupBy('d.purdue_level')
      .orderBy('d.purdue_level', 'ASC')
      .getRawMany<{ level: number; count: string }>();
    const byLevel = byLevelRows.map((r) => ({
      level: Number(r.level),
      count: Number(r.count),
    }));

    const byProtocolRows = await this.deviceRepo
      .createQueryBuilder('d')
      .select('d.protocol', 'protocol')
      .addSelect('COUNT(*)', 'count')
      .where('d.organization_id = :orgId', { orgId: organizationId })
      .groupBy('d.protocol')
      .orderBy('count', 'DESC')
      .getRawMany<{ protocol: string; count: string }>();
    const byProtocol = byProtocolRows.map((r) => ({
      protocol: r.protocol,
      count: Number(r.count),
    }));

    // ── CH-derived alarm summary (last 24h window) ──────────────────────────────
    const db = this.clickHouseService.getDatabase();
    const table = `${db}.db_ot_alarms`;
    const params = { orgId: organizationId };

    let activeAlarms = 0;
    let criticalAlarms = 0;
    let crossZoneViolations = 0;

    try {
      const client = this.clickHouseService.getClient();
      const summaryResult = await client.query({
        query: `
          SELECT
            countIf(state != 'cleared' AND state != 'resolved') AS active_alarms,
            countIf(severity >= 8) AS critical_alarms,
            countIf(alarm_type = 'cross_zone_violation') AS cross_zone
          FROM ${table}
          WHERE organization_id = {orgId:String}
            AND timestamp >= now64(3) - INTERVAL 24 HOUR
        `,
        query_params: params,
        format: 'JSONEachRow',
      });
      const sRows = await summaryResult.json<any>();
      if (sRows.length) {
        activeAlarms = Number(sRows[0].active_alarms ?? 0);
        criticalAlarms = Number(sRows[0].critical_alarms ?? 0);
        crossZoneViolations = Number(sRows[0].cross_zone ?? 0);
      }
    } catch (err: any) {
      this.logger.error(`getOverview alarm summary failed: ${err?.message}`);
    }

    return {
      summary: {
        devices,
        assets,
        tags,
        activeAlarms,
        criticalAlarms,
        purdueZones,
        crossZoneViolations,
        badQualityTags,
      },
      byLevel,
      byProtocol,
    };
  }

  // ── Purdue zones ──────────────────────────────────────────────────────────────
  async getPurdueZones(organizationId: string): Promise<OtPurdueZonesResult> {
    const zoneRows = await this.zoneRepo.find({
      where: { organizationId },
      order: { level: 'ASC' },
    });

    // Device counts per Purdue level → attributed to the zone(s) at that level.
    const deviceCountRows = await this.deviceRepo
      .createQueryBuilder('d')
      .select('d.purdue_level', 'level')
      .addSelect('COUNT(*)', 'count')
      .where('d.organization_id = :orgId', { orgId: organizationId })
      .groupBy('d.purdue_level')
      .getRawMany<{ level: number; count: string }>();
    const countByLevel = new Map<number, number>();
    for (const r of deviceCountRows) {
      countByLevel.set(Number(r.level), Number(r.count));
    }

    const zones: OtPurdueZoneItem[] = zoneRows.map((z) => ({
      id: z.id,
      name: z.name,
      level: z.level,
      policy: z.policy ?? {},
      deviceCount: countByLevel.get(z.level) ?? 0,
    }));

    // ── Cross-zone violation counts (last 24h) keyed by purdue_level ────────────
    const db = this.clickHouseService.getDatabase();
    const table = `${db}.db_ot_alarms`;
    const violationByLevel = new Map<number, number>();
    try {
      const client = this.clickHouseService.getClient();
      const vResult = await client.query({
        query: `
          SELECT purdue_level AS level, count() AS count
          FROM ${table}
          WHERE organization_id = {orgId:String}
            AND alarm_type = 'cross_zone_violation'
            AND timestamp >= now64(3) - INTERVAL 24 HOUR
          GROUP BY purdue_level
        `,
        query_params: { orgId: organizationId },
        format: 'JSONEachRow',
      });
      const vRows = await vResult.json<any>();
      for (const r of vRows) {
        violationByLevel.set(Number(r.level), Number(r.count));
      }
    } catch (err: any) {
      this.logger.error(`getPurdueZones violation counts failed: ${err?.message}`);
    }

    // ── Links: derive adjacency (level N → N+1) + policy allow-list ──────────────
    const sorted = [...zones].sort((a, b) => a.level - b.level);
    const links: OtPurdueZoneLink[] = [];
    for (let i = 0; i < sorted.length - 1; i++) {
      const from = sorted[i];
      const to = sorted[i + 1];
      // Policy jsonb may declare `{ allowedZones: [name|level, ...] }` or
      // `{ deny: [...] }`; default adjacency between consecutive levels is allowed.
      const allowed = this.isZoneLinkAllowed(from, to);
      const violationCount =
        (violationByLevel.get(from.level) ?? 0) + (violationByLevel.get(to.level) ?? 0);
      links.push({
        fromZone: from.id,
        toZone: to.id,
        allowed,
        violationCount,
      });
    }

    return { zones, links };
  }

  private isZoneLinkAllowed(
    from: OtPurdueZoneItem,
    to: OtPurdueZoneItem,
  ): boolean {
    const policy = from.policy ?? {};
    const allowedZones = policy.allowedZones;
    if (Array.isArray(allowedZones)) {
      return allowedZones.some(
        (z) => z === to.name || z === to.level || z === String(to.level),
      );
    }
    const deny = policy.deny;
    if (Array.isArray(deny)) {
      return !deny.some(
        (z) => z === to.name || z === to.level || z === String(to.level),
      );
    }
    // Default: consecutive Purdue levels may communicate.
    return true;
  }
}
