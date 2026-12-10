import { Injectable, Logger, Inject, Optional } from "@nestjs/common";
import { DataSource } from "typeorm";
import {
  ClickHouseService,
  ExemplarRecord,
  KubernetesMetricRecord,
  LogRecord,
  MetricRecord,
  TraceRecord,
} from "@/shared/clickhouse/clickhouse.service";
import {
  QUEUE_SERVICE,
  IQueueService,
  QUEUE_NAMES,
} from "@/shared/queue/interfaces/queue.interface";
import { OtlpIngestionJobType } from "@/shared/queue/processors/otlp-ingestion.processor";
import { DataMaskingService } from "@/modules/data-masking/infrastructure/services/DataMasking.service";
import { DbUniversalMetricRouter } from "@/modules/telemetry/metrics/infrastructure/services";
import { OpenInferenceNormalizer } from "@/modules/ai-obs/application/services/OpenInferenceNormalizer.service";
import { AiObsSpanWriter } from "@/modules/ai-obs/infrastructure/writers/AiObsSpanWriter.service";
import { ErrorTrackingOtlpTap } from "@/modules/monitoring/error-tracking/ingest/ErrorTrackingOtlpTap";

/**
 * OtlpIngestionService
 *
 * Transport-agnostic OTLP ingestion pipeline. Given an OTLP request already
 * decoded to a plain object (resourceMetrics/resourceSpans/resourceLogs, in
 * either camelCase or snake_case) plus an authenticated `organizationId`, it
 * transforms the payload into typed ClickHouse records and enqueues them via
 * BullMQ (or inserts directly as a fallback), applying the same k8s/DB routing,
 * AI-observability normalization, PII masking and error-tracking taps.
 *
 * Both the HTTP {@link OtlpIngestController} and the native gRPC
 * {@link OtlpGrpcController} call this ONE service — the ingestion logic is not
 * forked per transport. The HTTP controller owns body parsing (protobuf/JSON);
 * the gRPC controller receives an already-decoded protobuf object.
 *
 * `organizationId` is ALWAYS supplied by the caller from the authenticated API
 * key — never read from the request payload (anti-IDOR).
 */
@Injectable()
export class OtlpIngestionService {
  private readonly logger = new Logger("OtlpIngestion");

  constructor(
    private readonly clickhouse: ClickHouseService,
    private readonly dataSource: DataSource,
    private readonly dbUniversalMetricRouter: DbUniversalMetricRouter,
    @Optional()
    @Inject(QUEUE_SERVICE)
    private readonly queueService?: IQueueService,
    @Optional()
    private readonly dataMaskingService?: DataMaskingService,
    @Optional()
    private readonly aiObsNormalizer?: OpenInferenceNormalizer,
    @Optional()
    private readonly aiObsSpanWriter?: AiObsSpanWriter,
    @Optional()
    private readonly errorTrackingTap?: ErrorTrackingOtlpTap,
  ) {
    if (this.queueService) {
      this.logger.log("BullMQ async ingestion enabled");
    } else {
      this.logger.warn(
        "BullMQ unavailable — using synchronous ClickHouse inserts",
      );
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // Ingestion — parse OTLP → typed records → enqueue or direct insert
  // ═══════════════════════════════════════════════════════════════════════

  async ingestMetrics(
    body: any,
    version: string,
    organizationId: string,
  ): Promise<{ partialSuccess: Record<string, never> }> {
    try {
      const resourceMetrics =
        body?.resourceMetrics || body?.resource_metrics || [];
      const records: MetricRecord[] = [];
      const exemplarRecords: ExemplarRecord[] = [];

      for (const rm of resourceMetrics) {
        const serviceName = this.extractServiceName(rm.resource);
        const resAttrs = this.flattenAttributes(rm.resource?.attributes);
        const scopeMetrics = rm.scopeMetrics || rm.scope_metrics || [];
        for (const sm of scopeMetrics) {
          for (const metric of sm.metrics || []) {
            const { metrics: flattened, exemplars } = this.flattenMetric(
              metric,
              serviceName,
              organizationId,
              resAttrs,
            );
            records.push(...flattened);
            exemplarRecords.push(...exemplars);
          }
        }
      }

      if (records.length === 0 && exemplarRecords.length === 0) {
        return { partialSuccess: {} };
      }

      // ── Kubernetes pod-level metrics: route k8s.pod.* datapoints to the
      // dedicated kubernetes_metrics table (resource_type='pod'). ──
      const { k8sPod: k8sPodRecords, rest: nonK8sRecords } =
        this.splitK8sPodMetrics(records, organizationId);
      if (k8sPodRecords.length > 0) {
        this.clickhouse.insertKubernetesMetrics(k8sPodRecords).catch((err) => {
          this.logger.error(
            `Kubernetes pod metric routing failed: ${err.message}`,
            err.stack,
          );
        });
      }

      // ── Universal batch splitting: route all DB metrics by prefix ──
      const split = this.dbUniversalMetricRouter.splitBatch(nonK8sRecords);

      const genericRecords = split.generic;

      if (genericRecords.length > 0) {
        if (this.queueService) {
          await this.queueService.addJob(QUEUE_NAMES.OTLP_INGESTION, {
            type: OtlpIngestionJobType.INGEST_METRICS,
            payload: { metrics: genericRecords } as unknown as Record<
              string,
              unknown
            >,
            metadata: { organizationId },
          });
        } else {
          await this.clickhouse.insertMetrics(genericRecords);
        }
      }

      // Route all other DB metrics via universal direct-CH router
      if (split.dbMetrics.size > 0) {
        this.dbUniversalMetricRouter
          .routeToDbMonitoring(split.dbMetrics)
          .catch((err) => {
            this.logger.error(
              `Universal DB metric routing failed: ${err.message}`,
              err.stack,
            );
          });

        const instanceIds = new Set<string>();
        for (const { records } of split.dbMetrics.values()) {
          for (const r of records) {
            const attrs = r.resource_attributes || {};
            const iid =
              attrs["db.instance.id"] || attrs["db.instance.identifier"] || "";
            if (iid) instanceIds.add(iid);
          }
        }
        if (instanceIds.size > 0) {
          // SECURITY: parameterized query + organization_id scoping to prevent
          // SQL injection and cross-tenant IDOR.
          this.dataSource
            .query(
              `UPDATE database_instances SET last_seen_at = now(), status = 'online'
             WHERE id = ANY($1::text[]) AND organization_id = $2 AND deleted_at IS NULL`,
              [[...instanceIds], organizationId],
            )
            .catch((e: any) =>
              this.logger.warn(`last_seen_at update failed: ${e.message}`),
            );
        }
      }

      // Exemplars always go through the generic path
      if (exemplarRecords.length > 0) {
        if (this.queueService) {
          await this.queueService.addJob(QUEUE_NAMES.OTLP_INGESTION, {
            type: OtlpIngestionJobType.INGEST_EXEMPLARS,
            payload: { exemplars: exemplarRecords } as unknown as Record<
              string,
              unknown
            >,
            metadata: { organizationId },
          });
        } else {
          await this.clickhouse.insertExemplars(exemplarRecords);
        }
      }

      const dbCount = [...split.dbMetrics.values()].reduce(
        (s, v) => s + v.records.length,
        0,
      );
      this.logger.log(
        `[${version}] Ingested ${genericRecords.length} generic + ${split.dbPostgres.length} db.postgresql + ${dbCount} other-DB metric data points` +
          (split.rejectedCount > 0
            ? ` (${split.rejectedCount} rejected)`
            : "") +
          (exemplarRecords.length > 0
            ? ` + ${exemplarRecords.length} exemplars`
            : "") +
          ` from ${resourceMetrics.length} resources`,
      );
      return { partialSuccess: {} };
    } catch (error) {
      this.logger.error(
        `[${version}] Failed to ingest metrics: ${error.message}`,
        error.stack,
      );
      return { partialSuccess: {} };
    }
  }

  async ingestTraces(
    body: any,
    version: string,
    organizationId: string,
  ): Promise<{ partialSuccess: Record<string, never> }> {
    try {
      const resourceSpans = body?.resourceSpans || body?.resource_spans || [];
      const records: TraceRecord[] = [];

      for (const rs of resourceSpans) {
        const serviceName = this.extractServiceName(rs.resource);
        const scopeSpans = rs.scopeSpans || rs.scope_spans || [];
        for (const ss of scopeSpans) {
          for (const span of ss.spans || []) {
            const startTime =
              span.startTimeUnixNano || span.start_time_unix_nano;
            const endTime = span.endTimeUnixNano || span.end_time_unix_nano;
            const traceId = this.bytesToHex(span.traceId || span.trace_id);
            const spanId = this.bytesToHex(span.spanId || span.span_id);
            const parentSpanId = this.bytesToHex(
              span.parentSpanId || span.parent_span_id,
            );
            const spanKind = span.kind ?? span.span_kind;

            records.push({
              timestamp: this.nanoToClickHouseTs(startTime),
              trace_id: traceId,
              span_id: spanId,
              parent_span_id: parentSpanId,
              span_name: span.name || "",
              span_kind: this.mapSpanKind(spanKind),
              service_name: serviceName,
              organization_id: organizationId,
              status_code: this.mapStatusCode(span.status?.code),
              status_message: span.status?.message || "",
              duration_ns:
                endTime && startTime
                  ? Number(BigInt(endTime) - BigInt(startTime))
                  : 0,
              resource_attributes: this.flattenAttributes(
                rs.resource?.attributes,
              ),
              span_attributes: this.flattenAttributes(span.attributes),
            });
          }
        }
      }

      if (records.length === 0) {
        return { partialSuccess: {} };
      }

      // ── AI Observability: OpenInference normalizer ──
      if (this.aiObsNormalizer && this.aiObsSpanWriter) {
        try {
          const { spans, traces } = this.aiObsNormalizer.normalize(
            records,
            organizationId,
          );
          if (spans.length > 0) {
            void this.aiObsSpanWriter
              .writeNormalized(spans, traces, organizationId)
              .catch((err) =>
                this.logger.warn(
                  `ai-obs span write failed: ${err?.message ?? err}`,
                ),
              );
          }
        } catch (err) {
          this.logger.warn(
            `ai-obs normalization skipped: ${(err as Error).message}`,
          );
        }
      }

      // ── Error Tracking (TFO-Sentry): native OTLP tap ──
      if (this.errorTrackingTap) {
        void this.errorTrackingTap
          .tapTraces(resourceSpans, organizationId)
          .catch((err) =>
            this.logger.warn(
              `error-tracking trace tap skipped: ${err?.message ?? err}`,
            ),
          );
      }

      if (this.queueService) {
        await this.queueService.addJob(QUEUE_NAMES.OTLP_INGESTION, {
          type: OtlpIngestionJobType.INGEST_TRACES,
          payload: { traces: records } as unknown as Record<string, unknown>,
          metadata: { organizationId },
        });
      } else {
        await this.clickhouse.insertTraces(records);
      }

      this.logger.log(
        `[${version}] Ingested ${records.length} spans from ${resourceSpans.length} resources`,
      );
      return { partialSuccess: {} };
    } catch (error) {
      this.logger.error(
        `[${version}] Failed to ingest traces: ${error.message}`,
        error.stack,
      );
      return { partialSuccess: {} };
    }
  }

  async ingestLogs(
    body: any,
    version: string,
    organizationId: string,
  ): Promise<{ partialSuccess: Record<string, never> }> {
    try {
      const resourceLogs = body?.resourceLogs || body?.resource_logs || [];
      const records: LogRecord[] = [];

      for (const rl of resourceLogs) {
        const serviceName = this.extractServiceName(rl.resource);
        const scopeLogs = rl.scopeLogs || rl.scope_logs || [];
        for (const sl of scopeLogs) {
          const logRecords = sl.logRecords || sl.log_records || [];
          for (const log of logRecords) {
            const timeNano = log.timeUnixNano || log.time_unix_nano;
            const traceId = this.bytesToHex(log.traceId || log.trace_id);
            const spanId = this.bytesToHex(log.spanId || log.span_id);
            const traceFlags = log.flags || log.trace_flags || 0;
            const severityText = log.severityText || log.severity_text || "";
            const severityNumber =
              log.severityNumber || log.severity_number || 0;

            records.push({
              timestamp: this.nanoToClickHouseTs(timeNano),
              trace_id: traceId,
              span_id: spanId,
              trace_flags: traceFlags,
              severity_text: severityText,
              severity_number: severityNumber,
              service_name: serviceName,
              organization_id: organizationId,
              body: this.extractBodyValue(log.body),
              resource_attributes: this.flattenAttributes(
                rl.resource?.attributes,
              ),
              scope_name: sl.scope?.name || "",
              scope_version: sl.scope?.version || "",
              log_attributes: this.flattenAttributes(log.attributes),
            });
          }
        }
      }

      if (records.length === 0) {
        return { partialSuccess: {} };
      }

      // Apply PII masking policies (no-op if DataMaskingModule not loaded)
      const maskedRecords = this.dataMaskingService
        ? await this.dataMaskingService.applyToLogs(records, organizationId)
        : records;

      // ── Error Tracking (TFO-Sentry): native OTLP tap ──
      if (this.errorTrackingTap) {
        void this.errorTrackingTap
          .tapLogs(resourceLogs, organizationId)
          .catch((err) =>
            this.logger.warn(
              `error-tracking log tap skipped: ${err?.message ?? err}`,
            ),
          );
      }

      if (this.queueService) {
        await this.queueService.addJob(QUEUE_NAMES.OTLP_INGESTION, {
          type: OtlpIngestionJobType.INGEST_LOGS,
          payload: { logs: maskedRecords } as unknown as Record<
            string,
            unknown
          >,
          metadata: { organizationId },
        });
      } else {
        await this.clickhouse.insertLogs(maskedRecords);
      }

      this.logger.log(
        `[${version}] Ingested ${maskedRecords.length} logs from ${resourceLogs.length} resources`,
      );
      return { partialSuccess: {} };
    } catch (error) {
      this.logger.error(
        `[${version}] Failed to ingest logs: ${error.message}`,
        error.stack,
      );
      return { partialSuccess: {} };
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // Helpers — ID and Timestamp Conversion
  // ═══════════════════════════════════════════════════════════════════════

  private bytesToHex(value: any): string {
    if (!value) return "";
    if (typeof value === "string") return value;
    const bytes = value.data ?? value;
    if (!bytes || typeof bytes[Symbol.iterator] !== "function")
      return String(value);
    return Array.from(bytes as Iterable<number>)
      .map((b: number) => b.toString(16).padStart(2, "0"))
      .join("");
  }

  private extractBodyValue(body: any): string {
    if (!body) return "";
    if (typeof body === "string") return body;
    if (body.stringValue !== undefined) return String(body.stringValue);
    if (body.intValue !== undefined) return String(body.intValue);
    if (body.doubleValue !== undefined) return String(body.doubleValue);
    if (body.boolValue !== undefined) return String(body.boolValue);
    if (body.bytesValue !== undefined) return String(body.bytesValue);
    if (body.kvlistValue) return JSON.stringify(body.kvlistValue);
    if (body.arrayValue) return JSON.stringify(body.arrayValue);
    return JSON.stringify(body);
  }

  private nanoToClickHouseTs(nanoStr: string | number | undefined): string {
    if (!nanoStr) return this.dateToClickHouseTs(new Date());
    const nanos = BigInt(nanoStr);
    const ms = Number(nanos / 1000000n);
    const subSecNanos = Number(nanos % 1000000000n);
    const d = new Date(ms);
    const p = (n: number, len = 2) => String(n).padStart(len, "0");
    return (
      `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ` +
      `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}.` +
      `${String(subSecNanos).padStart(9, "0")}`
    );
  }

  private dateToClickHouseTs(d: Date): string {
    const p = (n: number, len = 2) => String(n).padStart(len, "0");
    return (
      `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ` +
      `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}.` +
      `${p(d.getUTCMilliseconds(), 3)}000000`
    );
  }

  // ═══════════════════════════════════════════════════════════════════════
  // Helpers — Data Extraction
  // ═══════════════════════════════════════════════════════════════════════

  private extractServiceName(resource: any): string {
    if (!resource?.attributes) return "unknown";
    const candidates = [
      "service.name",
      "k8s.deployment.name",
      "app",
      "k8s.pod.name",
    ];
    for (const key of candidates) {
      const val = this.extractAttrValue(resource.attributes, key);
      if (val) return val;
    }
    return "unknown";
  }

  private extractAttrValue(attributes: any, key: string): string | null {
    if (!attributes) return null;
    if (Array.isArray(attributes)) {
      const attr = attributes.find((a: any) => (a.key ?? a.Key) === key);
      if (!attr) return null;
      const val = attr.value ?? attr.Value;
      if (typeof val === "string") return val || null;
      return val?.stringValue ?? val?.StringValue ?? val?.string_value ?? null;
    }
    const val = attributes[key];
    if (typeof val === "string") return val || null;
    if (val && typeof val === "object") {
      return val.stringValue ?? val.StringValue ?? val.string_value ?? null;
    }
    return null;
  }

  private flattenAttributes(attributes: any): Record<string, string> {
    if (!attributes) return {};
    const result: Record<string, string> = {};

    if (Array.isArray(attributes)) {
      for (const attr of attributes) {
        const key = attr.key ?? attr.Key;
        if (!key) continue;
        const value = attr.value ?? attr.Value;
        if (typeof value === "string") {
          result[key] = value;
        } else if (value?.stringValue !== undefined)
          result[key] = value.stringValue;
        else if (value?.StringValue !== undefined)
          result[key] = value.StringValue;
        else if (value?.string_value !== undefined)
          result[key] = value.string_value;
        else if (value?.intValue !== undefined)
          result[key] = String(value.intValue);
        else if (value?.IntValue !== undefined)
          result[key] = String(value.IntValue);
        else if (value?.int_value !== undefined)
          result[key] = String(value.int_value);
        else if (value?.doubleValue !== undefined)
          result[key] = String(value.doubleValue);
        else if (value?.DoubleValue !== undefined)
          result[key] = String(value.DoubleValue);
        else if (value?.double_value !== undefined)
          result[key] = String(value.double_value);
        else if (value?.boolValue !== undefined)
          result[key] = String(value.boolValue);
        else if (value?.BoolValue !== undefined)
          result[key] = String(value.BoolValue);
        else if (value?.bool_value !== undefined)
          result[key] = String(value.bool_value);
        else result[key] = JSON.stringify(value);
      }
      return result;
    }

    if (typeof attributes === "object") {
      for (const [key, value] of Object.entries(attributes)) {
        if (typeof value === "string") result[key] = value;
        else if (typeof value === "number" || typeof value === "boolean")
          result[key] = String(value);
        else if (value && typeof value === "object") {
          const v = value as any;
          result[key] =
            v.stringValue ??
            v.StringValue ??
            v.string_value ??
            String(
              v.intValue ??
                v.doubleValue ??
                v.boolValue ??
                JSON.stringify(value),
            );
        }
      }
    }

    return result;
  }

  /**
   * Split k8s.pod.* metrics out of a generic OTLP batch and map them to
   * KubernetesMetricRecord (resource_type='pod') for the kubernetes_metrics
   * table. organization_id comes from the authenticated ingestion context.
   */
  private splitK8sPodMetrics(
    records: MetricRecord[],
    organizationId: string,
  ): { k8sPod: KubernetesMetricRecord[]; rest: MetricRecord[] } {
    const k8sPod: KubernetesMetricRecord[] = [];
    const rest: MetricRecord[] = [];
    const nowIso = new Date().toISOString();

    for (const r of records) {
      if (!r.metric_name || !r.metric_name.startsWith("k8s.pod.")) {
        rest.push(r);
        continue;
      }

      const attrs = r.metric_attributes || {};
      const resAttrs = r.resource_attributes || {};

      const podName =
        attrs["pod"] ||
        attrs["k8s.pod.name"] ||
        resAttrs["k8s.pod.name"] ||
        "";
      if (!podName) {
        rest.push(r);
        continue;
      }

      const namespace =
        attrs["namespace"] ||
        attrs["k8s.namespace.name"] ||
        resAttrs["k8s.namespace.name"] ||
        "";
      const clusterId =
        attrs["cluster"] ||
        attrs["k8s.cluster.name"] ||
        attrs["k8s.cluster.id"] ||
        resAttrs["k8s.cluster.name"] ||
        resAttrs["k8s.cluster.id"] ||
        "";

      const labels: Record<string, string> = {};
      for (const [k, v] of Object.entries(attrs)) {
        if (
          k === "pod" ||
          k === "namespace" ||
          k === "cluster" ||
          k === "k8s.pod.name" ||
          k === "k8s.namespace.name" ||
          k === "k8s.cluster.name" ||
          k === "k8s.cluster.id"
        ) {
          continue;
        }
        labels[k] = v;
      }

      k8sPod.push({
        timestamp:
          typeof r.timestamp === "string"
            ? r.timestamp
            : r.timestamp.toISOString(),
        cluster_id: clusterId,
        resource_type: "pod",
        resource_name: podName,
        namespace,
        metric_name: r.metric_name,
        value: Number(r.value) || 0,
        labels,
        organization_id: r.organization_id || organizationId,
        workspace_id: r.workspace_id || "",
        tenant_id: r.tenant_id || "",
        ingestion_source: "otlp_agent",
        ingestion_time: nowIso,
      });
    }

    return { k8sPod, rest };
  }

  private flattenMetric(
    metric: any,
    serviceName: string,
    organizationId: string,
    resourceAttributes: Record<string, string>,
  ): { metrics: MetricRecord[]; exemplars: ExemplarRecord[] } {
    const metrics: MetricRecord[] = [];
    const exemplars: ExemplarRecord[] = [];
    const metricName = metric.name || "unknown";
    const metricType = this.detectMetricType(metric);
    const unit = metric.unit || "";

    const dataPoints =
      metric.gauge?.dataPoints ||
      metric.gauge?.data_points ||
      metric.sum?.dataPoints ||
      metric.sum?.data_points ||
      metric.histogram?.dataPoints ||
      metric.histogram?.data_points ||
      metric.summary?.dataPoints ||
      metric.summary?.data_points ||
      [];

    for (const dp of dataPoints) {
      const timeNano = dp.timeUnixNano || dp.time_unix_nano;
      const timestamp = this.nanoToClickHouseTs(timeNano);

      const value =
        dp.asDouble ??
        dp.as_double ??
        dp.asInt ??
        dp.as_int ??
        dp.sum ??
        dp.count ??
        0;

      const dpAttrs = this.flattenAttributes(dp.attributes);

      metrics.push({
        timestamp,
        metric_name: metricName,
        metric_type: metricType,
        value: Number(value),
        service_name: serviceName,
        organization_id: organizationId,
        resource_attributes: resourceAttributes,
        metric_attributes: dpAttrs,
        unit,
      });

      const dpExemplars = dp.exemplars || [];
      for (const ex of dpExemplars) {
        const exTimeNano = ex.timeUnixNano || ex.time_unix_nano;
        const exTimestamp = exTimeNano
          ? this.nanoToClickHouseTs(exTimeNano)
          : timestamp;
        const traceId = this.bytesToHex(ex.traceId || ex.trace_id);
        const spanId = this.bytesToHex(ex.spanId || ex.span_id);

        if (!traceId) continue;

        const exValue =
          ex.asDouble ?? ex.as_double ?? ex.asInt ?? ex.as_int ?? Number(value);

        exemplars.push({
          timestamp: exTimestamp,
          metric_name: metricName,
          value: Number(exValue),
          trace_id: traceId,
          span_id: spanId || "",
          labels: dpAttrs,
          filtered_labels: this.flattenAttributes(
            ex.filteredAttributes || ex.filtered_attributes,
          ),
          service_name: serviceName,
          organization_id: organizationId,
        });
      }
    }

    return { metrics, exemplars };
  }

  private detectMetricType(
    metric: any,
  ): "gauge" | "counter" | "histogram" | "summary" {
    if (metric.gauge) return "gauge";
    if (metric.sum) return "counter";
    if (metric.histogram) return "histogram";
    if (metric.summary) return "summary";
    return "gauge";
  }

  private mapSpanKind(
    kind: number | undefined,
  ): "UNSPECIFIED" | "INTERNAL" | "SERVER" | "CLIENT" | "PRODUCER" | "CONSUMER" {
    switch (kind) {
      case 1:
        return "INTERNAL";
      case 2:
        return "SERVER";
      case 3:
        return "CLIENT";
      case 4:
        return "PRODUCER";
      case 5:
        return "CONSUMER";
      default:
        return "INTERNAL";
    }
  }

  private mapStatusCode(code: number | undefined): "UNSET" | "OK" | "ERROR" {
    switch (code) {
      case 1:
        return "OK";
      case 2:
        return "ERROR";
      default:
        return "UNSET";
    }
  }
}
