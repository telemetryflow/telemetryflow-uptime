import { Injectable, Logger } from "@nestjs/common";
import { Cron } from "@nestjs/schedule";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { SnmpDeviceConfigEntity, SnmpVersion } from "../persistence/entities/SnmpDeviceConfig.entity";
import { NetworkNodeRepository } from "../persistence/NetworkNodeRepository";
import { NetworkConnectionRepository } from "../persistence/NetworkConnectionRepository";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { NetworkNodeStatus, NodeType } from "../../domain/aggregates/NetworkNode";
import { ConnectionType, ConnectionStatus } from "../../domain/aggregates/NetworkConnection";

/**
 * Standard SNMP OIDs used for network device monitoring.
 */
const OID = {
  // System
  sysDescr: "1.3.6.1.2.1.1.1.0",
  sysName: "1.3.6.1.2.1.1.5.0",
  sysUpTime: "1.3.6.1.2.1.1.3.0",

  // Interface table (IF-MIB)
  ifTable: "1.3.6.1.2.1.2.2",
  ifDescr: "1.3.6.1.2.1.2.2.1.2",       // Interface name
  ifOperStatus: "1.3.6.1.2.1.2.2.1.8",  // 1=up 2=down
  ifInOctets: "1.3.6.1.2.1.2.2.1.10",   // Bytes received
  ifOutOctets: "1.3.6.1.2.1.2.2.1.16",  // Bytes sent
  ifInErrors: "1.3.6.1.2.1.2.2.1.14",
  ifOutErrors: "1.3.6.1.2.1.2.2.1.20",
  ifSpeed: "1.3.6.1.2.1.2.2.1.5",       // Interface speed (bps)

  // IP address table
  ipAdEntAddr: "1.3.6.1.2.1.4.20.1.1",  // IP addresses on device
  ipAdEntIfIndex: "1.3.6.1.2.1.4.20.1.2",

  // ARP table (ipNetToMedia)
  arpTable: "1.3.6.1.2.1.4.22.1",
  arpIpAddress: "1.3.6.1.2.1.4.22.1.3", // IP of neighbour
  arpMac: "1.3.6.1.2.1.4.22.1.2",       // MAC of neighbour

  // HOST-MIB (hrProcessorLoad, hrStorageUsed)
  hrProcessorLoad: "1.3.6.1.2.1.25.3.3.1.2",  // CPU %
  hrStorageTable: "1.3.6.1.2.1.25.2.3",
};

type SnmpSession = any; // net-snmp Session type

@Injectable()
export class SnmpDiscoveryService {
  private readonly logger = new Logger(SnmpDiscoveryService.name);

  /** net-snmp module — loaded lazily so app starts even if package not installed */
  private snmpModule: any = null;

  constructor(
    @InjectRepository(SnmpDeviceConfigEntity)
    private readonly snmpConfigRepo: Repository<SnmpDeviceConfigEntity>,
    private readonly nodeRepository: NetworkNodeRepository,
    private readonly connectionRepository: NetworkConnectionRepository,
    private readonly clickHouseService: ClickHouseService,
  ) {
    this.loadSnmpModule();
  }

  private loadSnmpModule(): void {
    try {
      this.snmpModule = require("net-snmp");
    } catch {
      this.logger.warn(
        "net-snmp package not found. SNMP discovery disabled. " +
        "Install with: npm install net-snmp",
      );
    }
  }

  /**
   * Poll all enabled SNMP devices every minute.
   * Collects interface traffic stats + ARP neighbour table.
   */
  @Cron("*/1 * * * *")
  async pollAllDevices(): Promise<void> {
    if (!this.snmpModule) return;

    const configs = await this.snmpConfigRepo.find({
      where: { enabled: true },
      relations: ["node"],
    });

    await Promise.allSettled(
      configs.map((cfg) => this.pollDevice(cfg)),
    );
  }

  /**
   * Poll a single device. Called by the cron and also on-demand via controller.
   */
  async pollDevice(cfg: SnmpDeviceConfigEntity): Promise<void> {
    if (!this.snmpModule) {
      this.logger.warn("net-snmp not available — cannot poll device");
      return;
    }

    const session = this.createSession(cfg);
    if (!session) return;

    try {
      // 1. Collect system info (uptime, name, description)
      const sysInfo = await this.getOids(session, [
        OID.sysDescr, OID.sysName, OID.sysUpTime,
      ]);

      // 2. Walk interface table for traffic stats
      const ifStats = await this.walkIfTable(session);

      // 3. Walk ARP table for neighbour discovery
      const arpEntries = await this.walkArpTable(session);

      // 4. Optionally collect CPU (HOST-MIB)
      const cpuOids = await this.getOids(session, [OID.hrProcessorLoad])
        .catch(() => ({}));

      // 5. Write traffic metrics to ClickHouse
      await this.writeTrafficToClickHouse(cfg, ifStats, cpuOids);

      // 6. Upsert neighbour nodes + connections from ARP table
      await this.upsertArpNeighbours(cfg, arpEntries);

      // 7. Update node status + last polled
      await this.nodeRepository.update(cfg.nodeId, {
        status: NetworkNodeStatus.HEALTHY,
        lastSeenAt: new Date(),
        discoveredFrom: "snmp",
        metadata: {
          snmpSysName: sysInfo[OID.sysName] ?? null,
          snmpSysDescr: sysInfo[OID.sysDescr] ?? null,
          snmpUptime: sysInfo[OID.sysUpTime] ?? null,
        },
      });

      await this.snmpConfigRepo.update(cfg.id, {
        lastPolledAt: new Date(),
        lastError: null,
        consecutiveErrors: 0,
      });

      this.logger.debug(
        `[SNMP] Polled ${cfg.host} (node=${cfg.nodeId}): ` +
        `${ifStats.length} interfaces, ${arpEntries.length} ARP entries`,
      );
    } catch (err: any) {
      this.logger.warn(`[SNMP] Poll failed for ${cfg.host}: ${err?.message}`);
      await this.snmpConfigRepo.update(cfg.id, {
        lastError: err?.message,
        consecutiveErrors: () => `consecutive_errors + 1` as any,
      });
    } finally {
      session.close();
    }
  }

  // ── Session creation ──────────────────────────────────────────────────────

  private createSession(cfg: SnmpDeviceConfigEntity): SnmpSession | null {
    try {
      if (cfg.version === SnmpVersion.V3) {
        const v3Options: Record<string, any> = {
          version: this.snmpModule.Version3,
        };
        if (cfg.securityName) v3Options.user = {
          name: cfg.securityName,
          level: this.mapSecurityLevel(cfg.securityLevel),
          authProtocol: this.mapAuthProtocol(cfg.authProtocol),
          authKey: cfg.authKey,
          privProtocol: this.mapPrivProtocol(cfg.privProtocol),
          privKey: cfg.privKey,
        };
        return this.snmpModule.createV3Session(cfg.host, v3Options.user ?? {}, {
          port: cfg.port,
          version: this.snmpModule.Version3,
        });
      }

      const version = cfg.version === SnmpVersion.V1
        ? this.snmpModule.Version1
        : this.snmpModule.Version2c;

      return this.snmpModule.createSession(cfg.host, cfg.community ?? "public", {
        port: cfg.port,
        version,
        timeout: 5000,
        retries: 1,
      });
    } catch (err: any) {
      this.logger.warn(`[SNMP] Cannot create session for ${cfg.host}: ${err?.message}`);
      return null;
    }
  }

  private mapSecurityLevel(level: string | null): number {
    const m = this.snmpModule;
    if (level === "authPriv") return m.SecurityLevel.authPriv;
    if (level === "authNoPriv") return m.SecurityLevel.authNoPriv;
    return m.SecurityLevel.noAuthNoPriv;
  }

  private mapAuthProtocol(proto: string | null): number {
    const m = this.snmpModule;
    if (proto === "SHA") return m.AuthProtocols.sha;
    if (proto === "SHA256") return m.AuthProtocols.sha256;
    if (proto === "SHA512") return m.AuthProtocols.sha512;
    return m.AuthProtocols.md5;
  }

  private mapPrivProtocol(proto: string | null): number {
    const m = this.snmpModule;
    if (proto === "AES") return m.PrivProtocols.aes;
    if (proto === "AES256") return m.PrivProtocols.aes256b;
    return m.PrivProtocols.des;
  }

  // ── OID helpers ───────────────────────────────────────────────────────────

  private getOids(session: SnmpSession, oids: string[]): Promise<Record<string, any>> {
    return new Promise((resolve, reject) => {
      session.get(oids, (err: any, varbinds: any[]) => {
        if (err) return reject(err);
        const result: Record<string, any> = {};
        for (const vb of varbinds) {
          if (this.snmpModule.isVarbindError(vb)) continue;
          result[vb.oid] = vb.value?.toString?.() ?? vb.value;
        }
        resolve(result);
      });
    });
  }

  private walkOid(session: SnmpSession, oid: string): Promise<any[]> {
    return new Promise((resolve, reject) => {
      const results: any[] = [];
      session.subtree(oid, 20, (varbinds: any[]) => {
        for (const vb of varbinds) {
          if (!this.snmpModule.isVarbindError(vb)) results.push(vb);
        }
      }, (err: any) => {
        if (err) return reject(err);
        resolve(results);
      });
    });
  }

  // ── Interface table ────────────────────────────────────────────────────────

  private async walkIfTable(session: SnmpSession): Promise<{
    index: number;
    name: string;
    operStatus: number;
    inOctets: number;
    outOctets: number;
    inErrors: number;
    outErrors: number;
    speedBps: number;
  }[]> {
    const vbs = await this.walkOid(session, OID.ifTable).catch(() => []);

    const byIndex: Record<number, any> = {};
    for (const vb of vbs) {
      const parts = vb.oid.split(".");
      const colId = parseInt(parts[parts.length - 2]);
      const ifIndex = parseInt(parts[parts.length - 1]);

      if (!byIndex[ifIndex]) byIndex[ifIndex] = { index: ifIndex };
      const entry = byIndex[ifIndex];

      // IF-MIB column numbers
      if (colId === 2)  entry.name = vb.value?.toString();
      if (colId === 5)  entry.speedBps = Number(vb.value) || 0;
      if (colId === 8)  entry.operStatus = Number(vb.value);
      if (colId === 10) entry.inOctets = Number(vb.value) || 0;
      if (colId === 16) entry.outOctets = Number(vb.value) || 0;
      if (colId === 14) entry.inErrors = Number(vb.value) || 0;
      if (colId === 20) entry.outErrors = Number(vb.value) || 0;
    }

    return Object.values(byIndex).filter((e) => e.name);
  }

  // ── ARP table ─────────────────────────────────────────────────────────────

  private async walkArpTable(session: SnmpSession): Promise<{
    ifIndex: number;
    mac: string;
    ipAddress: string;
  }[]> {
    const vbs = await this.walkOid(session, OID.arpTable).catch(() => []);
    const entries: { ifIndex: number; mac: string; ipAddress: string }[] = [];

    const ipByKey: Record<string, string> = {};
    const macByKey: Record<string, string> = {};
    const ifByKey: Record<string, number> = {};

    for (const vb of vbs) {
      const parts = vb.oid.split(".");
      const colId = parseInt(parts[11]); // ipNetToMediaTable column
      // Key = ifIndex.a.b.c.d
      const key = parts.slice(12).join(".");

      if (colId === 1) ifByKey[key] = Number(vb.value);
      if (colId === 2) macByKey[key] = Buffer.isBuffer(vb.value)
        ? Array.from(vb.value).map((b: number) => b.toString(16).padStart(2, "0")).join(":")
        : String(vb.value);
      if (colId === 3) ipByKey[key] = vb.value?.toString();
    }

    for (const key of Object.keys(ipByKey)) {
      entries.push({
        ifIndex: ifByKey[key] ?? 0,
        mac: macByKey[key] ?? "",
        ipAddress: ipByKey[key] ?? "",
      });
    }
    return entries;
  }

  // ── ClickHouse write ──────────────────────────────────────────────────────

  private async writeTrafficToClickHouse(
    cfg: SnmpDeviceConfigEntity,
    ifStats: Awaited<ReturnType<SnmpDiscoveryService["walkIfTable"]>>,
    cpuOids: Record<string, any>,
  ): Promise<void> {
    if (!ifStats.length) return;

    const db = this.clickHouseService.getDatabase();
    const trafficTable = `${db}.network_map_traffic`;
    const ts = new Date().toISOString().replace("T", " ").replace("Z", "");

    // Aggregate all interfaces into a single traffic record for the node
    const totalIn = ifStats.reduce((s, i) => s + i.inOctets, 0);
    const totalOut = ifStats.reduce((s, i) => s + i.outOctets, 0);
    const cpuValues = Object.values(cpuOids);
    const cpuAvg = cpuValues.length
      ? cpuValues.reduce((s, v) => s + Number(v), 0) / cpuValues.length
      : 0;

    try {
      await this.clickHouseService.getClient().insert({
        table: trafficTable,
        values: [{
          node_id: cfg.nodeId,
          organization_id: cfg.organizationId,
          timestamp: ts,
          network_in: totalIn,
          network_out: totalOut,
          cpu_usage: cpuAvg,
          memory_usage: 0,       // Not available via standard IF-MIB
          active_connections: 0,
          request_rate: 0,
          error_rate: 0,
          source: "snmp",
        }],
        format: "JSONEachRow",
      });
    } catch (err: any) {
      this.logger.warn(`[SNMP] Failed to write traffic to CH: ${err?.message}`);
    }
  }

  // ── ARP neighbour upsert ──────────────────────────────────────────────────

  private async upsertArpNeighbours(
    cfg: SnmpDeviceConfigEntity,
    arpEntries: Awaited<ReturnType<SnmpDiscoveryService["walkArpTable"]>>,
  ): Promise<void> {
    const { organizationId, nodeId } = cfg;
    let discovered = 0;

    for (const entry of arpEntries) {
      if (!entry.ipAddress || entry.ipAddress === "0.0.0.0") continue;

      // Look up or create a node for this neighbour IP
      let neighbour = await this.nodeRepository.findByIpAddress(organizationId, entry.ipAddress);
      if (!neighbour) {
        neighbour = await this.nodeRepository.create({
          name: entry.ipAddress,
          type: NodeType.SERVER,
          status: NetworkNodeStatus.UNKNOWN,
          ipAddress: entry.ipAddress,
          hostname: entry.ipAddress,
          organizationId,
          tags: ["discovered", "snmp", "arp"],
          discoveredFrom: "snmp-arp",
          lastSeenAt: new Date(),
        });
        discovered++;
      } else {
        await this.nodeRepository.update(neighbour.id, {
          lastSeenAt: new Date(),
        });
      }

      // Ensure a connection exists between this device and the neighbour
      const existing = await this.connectionRepository.findByOrganizationId(organizationId);
      const alreadyLinked = existing.some(
        (c) => c.sourceNodeId === nodeId && c.targetNodeId === neighbour.id,
      );
      if (!alreadyLinked) {
        await this.connectionRepository.create({
          sourceNodeId: nodeId,
          targetNodeId: neighbour.id,
          type: ConnectionType.TCP,
          status: ConnectionStatus.ESTABLISHED,
          organizationId,
          metadata: { discoveredFrom: "snmp-arp", mac: entry.mac },
        });
      }
    }

    if (discovered > 0) {
      this.logger.log(
        `[SNMP-ARP] org=${organizationId} device=${cfg.host}: +${discovered} new neighbours`,
      );
    }
  }
}
