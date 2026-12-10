import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Brackets } from 'typeorm';

import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import { FirewallDeviceEntity } from '../entities/FirewallDevice.entity';
import { FirewallRuleEntity } from '../entities/FirewallRule.entity';
import {
  IFirewallRepository,
  ListDevicesQuery,
  ListThreatsQuery,
  FirewallDeviceItem,
  FirewallRuleItem,
  ThreatEventItem,
  FirewallOverview,
  FirewallHaStatus,
  FirewallDeviceStatus,
  FirewallRuleAction,
} from '../../../domain/repositories/IFirewallRepository';

/**
 * Firewall repository — reads device/rule state from PostgreSQL and
 * threat/session telemetry from ClickHouse. All operations are org-scoped.
 * ClickHouse failures are logged and degrade to empty results (reads must not
 * 500 the console).
 */
@Injectable()
export class FirewallRepository implements IFirewallRepository {
  private readonly logger = new Logger(FirewallRepository.name);

  constructor(
    @InjectRepository(FirewallDeviceEntity)
    private readonly deviceRepo: Repository<FirewallDeviceEntity>,
    @InjectRepository(FirewallRuleEntity)
    private readonly ruleRepo: Repository<FirewallRuleEntity>,
    private readonly clickHouseService: ClickHouseService,
  ) {}

  private toDeviceItem(d: FirewallDeviceEntity): FirewallDeviceItem {
    return {
      id: d.id,
      name: d.name,
      vendor: d.vendor,
      model: d.model,
      mgmtIp: d.mgmtIp,
      haStatus: (d.haStatus as FirewallHaStatus) ?? 'unknown',
      status: (d.status as FirewallDeviceStatus) ?? 'unknown',
      lastSeenAt: d.lastSeenAt ? d.lastSeenAt.toISOString() : undefined,
    };
  }

  toRuleItem(r: FirewallRuleEntity): FirewallRuleItem {
    return {
      id: r.id,
      deviceId: r.deviceId,
      ruleName: r.ruleName,
      seq: r.seq,
      source: r.source,
      destination: r.destination,
      service: r.service,
      action: (r.action as FirewallRuleAction) ?? 'allow',
      enabled: r.enabled,
      hitCount: Number(r.hitCount ?? 0),
      unused: r.unused,
      shadowed: r.shadowed,
      shadowedBy: r.shadowedBy,
      permissive: r.permissive,
      duplicate: r.duplicate,
      lastHitAt: r.lastHitAt ? r.lastHitAt.toISOString() : undefined,
    };
  }

  async listDevices(
    query: ListDevicesQuery,
  ): Promise<{ items: FirewallDeviceItem[]; total: number }> {
    const qb = this.deviceRepo
      .createQueryBuilder('d')
      .where('d.organization_id = :orgId', { orgId: query.organizationId });

    if (query.vendor) qb.andWhere('d.vendor = :vendor', { vendor: query.vendor });
    if (query.status) qb.andWhere('d.status = :status', { status: query.status });
    if (query.search) {
      qb.andWhere(
        new Brackets((w) => {
          w.where('d.name ILIKE :s', { s: `%${query.search}%` }).orWhere(
            'd.mgmt_ip ILIKE :s',
            { s: `%${query.search}%` },
          );
        }),
      );
    }

    qb.orderBy('d.name', 'ASC').skip(query.offset).take(query.limit);

    const [rows, total] = await qb.getManyAndCount();
    return { items: rows.map((r) => this.toDeviceItem(r)), total };
  }

  async listRulesForDevice(
    organizationId: string,
    deviceId: string,
  ): Promise<{ items: FirewallRuleItem[] }> {
    const rows = await this.ruleRepo.find({
      where: { organizationId, deviceId },
      order: { seq: 'ASC' },
    });
    return { items: rows.map((r) => this.toRuleItem(r)) };
  }

  async listThreats(
    query: ListThreatsQuery,
  ): Promise<{ items: ThreatEventItem[]; total: number }> {
    const db = this.clickHouseService.getDatabase();
    const table = `${db}.db_firewall_threat_events`;

    const conditions: string[] = ['organization_id = {orgId:String}'];
    const params: Record<string, string | number> = {
      orgId: query.organizationId,
    };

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
    if (query.threatType) {
      conditions.push('threat_type = {threatType:String}');
      params.threatType = query.threatType;
    }
    if (query.srcIp) {
      conditions.push('src_ip = {srcIp:String}');
      params.srcIp = query.srcIp;
    }
    if (query.dstIp) {
      conditions.push('dst_ip = {dstIp:String}');
      params.dstIp = query.dstIp;
    }
    if (query.deviceId) {
      conditions.push('device_id = {deviceId:String}');
      params.deviceId = query.deviceId;
    }
    if (query.mitreTechnique) {
      conditions.push('mitre_technique = {mitreTechnique:String}');
      params.mitreTechnique = query.mitreTechnique;
    }

    const where = conditions.join(' AND ');
    const listParams = { ...params, qLimit: query.limit, qOffset: query.offset };

    try {
      const countResult = await this.clickHouseService.getClient().query({
        query: `SELECT count() AS total FROM ${table} WHERE ${where}`,
        query_params: params,
        format: 'JSONEachRow',
      });
      const countRows = await countResult.json<{ total: string | number }>();
      const total = countRows.length ? Number(countRows[0].total) : 0;

      const result = await this.clickHouseService.getClient().query({
        query: `
          SELECT
            formatDateTime(timestamp, '%Y-%m-%d %H:%M:%S') AS timestamp,
            organization_id, tenant_id, device_id, vendor, severity, threat_type,
            src_ip, src_port, dst_ip, dst_port, protocol, application, url_category,
            action, rule_name, threat_id, threat_name, mitre_technique, repeat_count
          FROM ${table}
          WHERE ${where}
          ORDER BY timestamp DESC
          LIMIT {qLimit:UInt32} OFFSET {qOffset:UInt32}
        `,
        query_params: listParams,
        format: 'JSONEachRow',
      });
      const rows = await result.json<any>();
      const items: ThreatEventItem[] = rows.map((r: any) => ({
        timestamp: r.timestamp,
        organizationId: r.organization_id,
        tenantId: r.tenant_id ?? '',
        deviceId: r.device_id,
        vendor: r.vendor,
        severity: Number(r.severity),
        threatType: r.threat_type,
        srcIp: r.src_ip,
        srcPort: Number(r.src_port),
        dstIp: r.dst_ip,
        dstPort: Number(r.dst_port),
        protocol: r.protocol,
        application: r.application,
        urlCategory: r.url_category,
        action: r.action,
        ruleName: r.rule_name,
        threatId: r.threat_id,
        threatName: r.threat_name,
        mitreTechnique: r.mitre_technique,
        repeatCount: Number(r.repeat_count ?? 1),
      }));
      return { items, total };
    } catch (err: any) {
      this.logger.error(`listThreats failed: ${err?.message}`);
      return { items: [], total: 0 };
    }
  }

  async getOverview(organizationId: string): Promise<FirewallOverview> {
    // ── PG-derived counts (devices + rule flags) ──────────────────────────────
    const devices = await this.deviceRepo.count({ where: { organizationId } });

    const ruleFlagRow = await this.ruleRepo
      .createQueryBuilder('r')
      .select('COUNT(*) FILTER (WHERE r.unused = true)', 'unused')
      .addSelect('COUNT(*) FILTER (WHERE r.permissive = true)', 'permissive')
      .where('r.organization_id = :orgId', { orgId: organizationId })
      .getRawOne<{ unused: string; permissive: string }>();

    const unusedRules = Number(ruleFlagRow?.unused ?? 0);
    const permissiveRules = Number(ruleFlagRow?.permissive ?? 0);

    // ── CH-derived threat summary (today window) ──────────────────────────────
    const db = this.clickHouseService.getDatabase();
    const table = `${db}.db_firewall_threat_events`;
    const params = { orgId: organizationId };

    let threatsToday = 0;
    let criticalThreats = 0;
    let blockedToday = 0;
    let allowedToday = 0;
    let topThreatTypes: Array<{ type: string; count: number }> = [];
    let topSources: Array<{ srcIp: string; count: number }> = [];

    try {
      const client = this.clickHouseService.getClient();

      const summaryResult = await client.query({
        query: `
          SELECT
            sum(repeat_count) AS threats_today,
            sumIf(repeat_count, severity >= 8) AS critical_threats,
            sumIf(repeat_count, action IN ('deny', 'drop', 'block')) AS blocked_today,
            sumIf(repeat_count, action = 'allow') AS allowed_today
          FROM ${table}
          WHERE organization_id = {orgId:String}
            AND timestamp >= now64(3) - INTERVAL 24 HOUR
        `,
        query_params: params,
        format: 'JSONEachRow',
      });
      const sRows = await summaryResult.json<any>();
      if (sRows.length) {
        threatsToday = Number(sRows[0].threats_today ?? 0);
        criticalThreats = Number(sRows[0].critical_threats ?? 0);
        blockedToday = Number(sRows[0].blocked_today ?? 0);
        allowedToday = Number(sRows[0].allowed_today ?? 0);
      }

      const typesResult = await client.query({
        query: `
          SELECT threat_type AS type, sum(repeat_count) AS count
          FROM ${table}
          WHERE organization_id = {orgId:String}
            AND timestamp >= now64(3) - INTERVAL 24 HOUR
          GROUP BY threat_type
          ORDER BY count DESC
          LIMIT 10
        `,
        query_params: params,
        format: 'JSONEachRow',
      });
      const tRows = await typesResult.json<any>();
      topThreatTypes = tRows.map((r: any) => ({
        type: r.type,
        count: Number(r.count),
      }));

      const sourcesResult = await client.query({
        query: `
          SELECT src_ip AS srcIp, sum(repeat_count) AS count
          FROM ${table}
          WHERE organization_id = {orgId:String}
            AND timestamp >= now64(3) - INTERVAL 24 HOUR
          GROUP BY src_ip
          ORDER BY count DESC
          LIMIT 10
        `,
        query_params: params,
        format: 'JSONEachRow',
      });
      const srcRows = await sourcesResult.json<any>();
      topSources = srcRows.map((r: any) => ({
        srcIp: r.srcIp,
        count: Number(r.count),
      }));
    } catch (err: any) {
      this.logger.error(`getOverview threat summary failed: ${err?.message}`);
    }

    return {
      summary: {
        devices,
        threatsToday,
        criticalThreats,
        blockedToday,
        allowedToday,
        unusedRules,
        permissiveRules,
      },
      topThreatTypes,
      topSources,
    };
  }
}
