import { Injectable, Logger } from "@nestjs/common";
import { EventBus } from "@nestjs/cqrs";
import { ClickHouseService } from "@/shared/clickhouse/clickhouse.service";
import { LinkSaturationEvent } from "../../domain/events/LinkSaturation.event";

/** Interface utilisation (%) at or above which a LinkSaturationEvent is raised. */
const LINK_SATURATION_THRESHOLD_PCT = 90;

/**
 * One SNMP interface sample from the agent's snmp/ collector (IF-MIB). The agent
 * computes utilization % from consecutive counter deltas and the interface speed
 * (handling 32/64-bit counter wrap), so the backend just persists the sample.
 */
export interface InterfaceMetricSample {
  deviceId: string;
  deviceName?: string;
  ifIndex: number;
  ifName?: string;
  ifSpeedBps?: number;
  inOctets?: number;
  outOctets?: number;
  inErrors?: number;
  outErrors?: number;
  inDiscards?: number;
  outDiscards?: number;
  inUtilizationPct?: number;
  outUtilizationPct?: number;
  operStatus?: string;
  /** ISO-8601; defaults to now if omitted. */
  timestamp?: string;
}

/**
 * Ingests real SNMP interface metrics into ClickHouse
 * (db_network_interface_metrics). Called by the TelemetryFlow Agent's SNMP
 * collector. No mock — the table stays empty until real samples arrive. A
 * ClickHouse failure is logged, never thrown (ingestion must not 500 the agent).
 */
@Injectable()
export class InterfaceMetricsIngestionService {
  private readonly logger = new Logger(InterfaceMetricsIngestionService.name);

  constructor(
    private readonly clickHouseService: ClickHouseService,
    private readonly eventBus: EventBus,
  ) {}

  /**
   * Emit a LinkSaturationEvent per direction that crosses the threshold. The
   * event handler dedups per (interface, hour) so a sustained saturation raises
   * one alert, not one per sample.
   */
  private publishSaturationEvents(
    organizationId: string,
    samples: InterfaceMetricSample[],
    workspaceId?: string,
  ): void {
    for (const s of samples) {
      const checks: Array<["in" | "out", number | undefined]> = [
        ["in", s.inUtilizationPct],
        ["out", s.outUtilizationPct],
      ];
      for (const [direction, util] of checks) {
        if (typeof util === "number" && util >= LINK_SATURATION_THRESHOLD_PCT) {
          this.eventBus.publish(
            new LinkSaturationEvent(
              organizationId,
              s.deviceId,
              s.deviceName ?? s.deviceId,
              s.ifName ?? `if${s.ifIndex}`,
              direction,
              util,
              LINK_SATURATION_THRESHOLD_PCT,
              workspaceId,
            ),
          );
        }
      }
    }
  }

  async ingest(
    organizationId: string,
    samples: InterfaceMetricSample[],
    workspaceId?: string,
  ): Promise<{ ingested: number }> {
    if (!samples.length) return { ingested: 0 };

    const db = this.clickHouseService.getDatabase();
    const table = `${db}.db_network_interface_metrics`;
    const now = new Date().toISOString().replace("T", " ").replace("Z", "");

    const rows = samples.map((s) => ({
      timestamp: s.timestamp
        ? s.timestamp.replace("T", " ").replace("Z", "")
        : now,
      organization_id: organizationId,
      workspace_id: workspaceId ?? null,
      device_id: s.deviceId,
      device_name: s.deviceName ?? "",
      if_index: s.ifIndex,
      if_name: s.ifName ?? "",
      if_speed_bps: s.ifSpeedBps ?? 0,
      in_octets: s.inOctets ?? 0,
      out_octets: s.outOctets ?? 0,
      in_errors: s.inErrors ?? 0,
      out_errors: s.outErrors ?? 0,
      in_discards: s.inDiscards ?? 0,
      out_discards: s.outDiscards ?? 0,
      in_utilization_pct: s.inUtilizationPct ?? 0,
      out_utilization_pct: s.outUtilizationPct ?? 0,
      oper_status: s.operStatus ?? "unknown",
      source: "snmp",
    }));

    try {
      await this.clickHouseService.getClient().insert({
        table,
        values: rows,
        format: "JSONEachRow",
        // Durable async insert — WITHOUT these settings the raw client insert
        // silently no-ops on this ClickHouse build (the working metric/log/trace
        // inserts all pass the same settings). wait_for_async_insert=1 confirms
        // the row is flushed before we resolve.
        clickhouse_settings: { async_insert: 1, wait_for_async_insert: 1 },
      });
      // Raise link-saturation events off the durably-inserted samples.
      this.publishSaturationEvents(organizationId, samples, workspaceId);
      return { ingested: rows.length };
    } catch (err: any) {
      this.logger.error(`[SNMP] interface-metric insert failed: ${err?.message}`);
      return { ingested: 0 };
    }
  }
}
