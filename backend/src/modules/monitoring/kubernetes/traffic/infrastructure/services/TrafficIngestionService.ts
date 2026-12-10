import { Injectable, Logger } from '@nestjs/common';
import { EventBus } from '@nestjs/cqrs';

import { TrafficSourceChangedEvent } from '../../domain/events';
import {
  FlowRecord,
  TrafficFlowRepository,
} from '../persistence/repositories/TrafficFlowRepository';
import {
  SourceReport,
  TrafficSourceRepository,
} from '../persistence/repositories/TrafficSourceRepository';

/**
 * Agent-facing ingestion: normalizes + persists flow batches to ClickHouse
 * (raw + rollups + DNS + drops), and stores the latest per-cluster source
 * detection report to PostgreSQL, publishing a TrafficSourceChangedEvent when
 * the active source changes. A persistence failure is logged, never thrown.
 */
@Injectable()
export class TrafficIngestionService {
  private readonly logger = new Logger(TrafficIngestionService.name);

  constructor(
    private readonly flowRepo: TrafficFlowRepository,
    private readonly sourceRepo: TrafficSourceRepository,
    private readonly eventBus: EventBus,
  ) {}

  async ingestFlows(
    organizationId: string,
    clusterId: string,
    tenantId: string,
    flows: Array<Partial<FlowRecord> & { timestamp: string; source: string }>,
  ): Promise<{ ingested: number }> {
    const normalized: FlowRecord[] = flows.map((f) => ({
      timestamp: f.timestamp,
      source: f.source,
      sourceWorkload: f.sourceWorkload ?? '',
      sourceNamespace: f.sourceNamespace ?? '',
      destWorkload: f.destWorkload ?? '',
      destNamespace: f.destNamespace ?? '',
      protocol: f.protocol ?? '',
      port: f.port ?? 0,
      l7Protocol: f.l7Protocol ?? '',
      httpMethod: f.httpMethod ?? '',
      httpPath: f.httpPath ?? '',
      httpStatus: f.httpStatus ?? 0,
      bytesSent: f.bytesSent ?? 0,
      bytesRecv: f.bytesRecv ?? 0,
      packets: f.packets ?? 0,
      verdict: f.verdict ?? 'forwarded',
      dropReason: f.dropReason ?? '',
      latencyMs: f.latencyMs ?? 0,
      dnsQuery: f.dnsQuery ?? '',
      dnsRcode: f.dnsRcode ?? '',
      dnsTtl: f.dnsTtl ?? 0,
      sampleRatio: f.sampleRatio ?? 1,
    }));

    const ok = await this.flowRepo.ingest(organizationId, clusterId, tenantId, normalized);
    if (!ok) {
      this.logger.warn(`traffic flows for cluster ${clusterId} not persisted`);
    }
    return { ingested: ok ? normalized.length : 0 };
  }

  async reportSources(
    organizationId: string,
    tenantId: string | undefined,
    report: SourceReport,
  ): Promise<{ active: string; changed: boolean }> {
    const result = await this.sourceRepo.upsert(organizationId, tenantId, report);
    if (result.changed) {
      this.eventBus.publish(
        new TrafficSourceChangedEvent(
          organizationId,
          report.clusterId,
          result.previousActive,
          result.currentActive,
          tenantId,
        ),
      );
    }
    return { active: result.currentActive, changed: result.changed };
  }
}
