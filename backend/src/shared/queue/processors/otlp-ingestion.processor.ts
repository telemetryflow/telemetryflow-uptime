import { Injectable, Logger } from "@nestjs/common";
import { Job } from "bullmq";
import { BaseProcessor } from "./base.processor";
import { JobData } from "../interfaces/queue.interface";
import {
  ClickHouseService,
  ExemplarRecord,
  LogRecord,
  MetricRecord,
  TraceRecord,
} from "@/shared/clickhouse/clickhouse.service";

/**
 * OTLP Ingestion Job Types
 */
export enum OtlpIngestionJobType {
  INGEST_LOGS = "otlp.ingest.logs",
  INGEST_METRICS = "otlp.ingest.metrics",
  INGEST_TRACES = "otlp.ingest.traces",
  INGEST_EXEMPLARS = "otlp.ingest.exemplars",
  INGEST_BATCH = "otlp.ingest.batch",
}

/**
 * OTLP Ingestion Processor
 * Handles asynchronous processing of telemetry data ingestion via BullMQ.
 * Receives pre-parsed OTLP records from OtlpIngestController and batch-inserts
 * them into ClickHouse.
 */
@Injectable()
export class OtlpIngestionProcessor extends BaseProcessor {
  protected readonly logger = new Logger(OtlpIngestionProcessor.name);
  protected readonly processorName = "OtlpIngestionProcessor";

  constructor(private readonly clickhouse: ClickHouseService) {
    super();
  }

  async process(job: Job<JobData>): Promise<void> {
    this.validateJobData(job);
    const correlationId = this.getCorrelationId(job);

    this.logger.debug(`Processing OTLP ingestion job ${job.id}`, {
      type: job.data.type,
      correlationId,
    });

    switch (job.data.type) {
      case OtlpIngestionJobType.INGEST_LOGS:
        await this.processLogs(job);
        break;
      case OtlpIngestionJobType.INGEST_METRICS:
        await this.processMetrics(job);
        break;
      case OtlpIngestionJobType.INGEST_TRACES:
        await this.processTraces(job);
        break;
      case OtlpIngestionJobType.INGEST_EXEMPLARS:
        await this.processExemplars(job);
        break;
      case OtlpIngestionJobType.INGEST_BATCH:
        await this.processBatch(job);
        break;
      default:
        this.logger.warn(`Unknown job type: ${job.data.type}`);
    }

    this.onComplete(job);
  }

  private async processLogs(job: Job<JobData>): Promise<void> {
    const { logs } = job.data.payload as { logs: LogRecord[] };
    if (!logs || logs.length === 0) return;

    this.logger.debug(`Inserting ${logs.length} logs into ClickHouse`);
    await this.clickhouse.insertLogs(logs);
    this.logger.log(`Inserted ${logs.length} logs`);
  }

  private async processMetrics(job: Job<JobData>): Promise<void> {
    const { metrics } = job.data.payload as { metrics: MetricRecord[] };
    if (!metrics || metrics.length === 0) return;

    this.logger.debug(`Inserting ${metrics.length} metrics into ClickHouse`);
    await this.clickhouse.insertMetrics(metrics);
    this.logger.log(`Inserted ${metrics.length} metrics`);
  }

  private async processTraces(job: Job<JobData>): Promise<void> {
    const { traces } = job.data.payload as { traces: TraceRecord[] };
    if (!traces || traces.length === 0) return;

    this.logger.debug(`Inserting ${traces.length} traces into ClickHouse`);
    await this.clickhouse.insertTraces(traces);
    this.logger.log(`Inserted ${traces.length} traces`);
  }

  private async processExemplars(job: Job<JobData>): Promise<void> {
    const { exemplars } = job.data.payload as { exemplars: ExemplarRecord[] };
    if (!exemplars || exemplars.length === 0) return;

    this.logger.debug(`Inserting ${exemplars.length} exemplars into ClickHouse`);
    await this.clickhouse.insertExemplars(exemplars);
    this.logger.log(`Inserted ${exemplars.length} exemplars`);
  }

  private async processBatch(job: Job<JobData>): Promise<void> {
    const { logs, metrics, traces, exemplars } = job.data.payload as {
      logs?: LogRecord[];
      metrics?: MetricRecord[];
      traces?: TraceRecord[];
      exemplars?: ExemplarRecord[];
    };

    const promises: Promise<void>[] = [];

    if (logs?.length) {
      promises.push(
        this.clickhouse.insertLogs(logs).then(() => {
          this.logger.log(`Batch: inserted ${logs.length} logs`);
        }),
      );
    }
    if (metrics?.length) {
      promises.push(
        this.clickhouse.insertMetrics(metrics).then(() => {
          this.logger.log(`Batch: inserted ${metrics.length} metrics`);
        }),
      );
    }
    if (traces?.length) {
      promises.push(
        this.clickhouse.insertTraces(traces).then(() => {
          this.logger.log(`Batch: inserted ${traces.length} traces`);
        }),
      );
    }
    if (exemplars?.length) {
      promises.push(
        this.clickhouse.insertExemplars(exemplars).then(() => {
          this.logger.log(`Batch: inserted ${exemplars.length} exemplars`);
        }),
      );
    }

    await Promise.all(promises);
  }
}
