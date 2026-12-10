import { resolveOrganizationId } from "@/shared/utils/org-resolver";
import {
  Controller,
  Post,
  Req,
  HttpCode,
  HttpStatus,
  Logger,
  Headers,
  UseGuards,
} from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import { Request } from "express";
import {
  ClickHouseService,
  PrometheusMetricRecord,
} from "@/shared/clickhouse/clickhouse.service";
import {
  IngestionAuthGuard,
  IngestionAuthenticatedRequest,
} from "@/modules/api-keys/guards/IngestionAuth.guard";

// ─── Snappy decompression ────────────────────────────────────────────────────
const MAX_UNCOMPRESSED_BYTES = 64 * 1024 * 1024;

// snappyjs is a pure-JS Snappy codec — no native bindings required.
let snappyjs: {
  uncompress: (buf: Buffer, maxLength?: number) => Buffer;
} | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  snappyjs = require("snappyjs");
} catch {
  // snappy decompression unavailable — protobuf bodies without snappy will still be tried
}

// ─── Minimal Prometheus WriteRequest protobuf decoder ────────────────────────
//
// Proto schema (prometheus/prompb/remote.proto + types.proto):
//
//   message WriteRequest  { repeated TimeSeries timeseries = 1; }
//   message TimeSeries    { repeated Label labels = 1; repeated Sample samples = 2; }
//   message Label         { string name = 1; string value = 2; }
//   message Sample        { double value = 1; int64 timestamp = 2; }
//
// Wire types used:
//   0 = varint (int64 timestamp)
//   1 = 64-bit (double value)
//   2 = length-delimited (strings, embedded messages)

interface ProtoLabel {
  name: string;
  value: string;
}
interface ProtoSample {
  value: number;
  timestamp: number;
}
interface ProtoTimeSeries {
  labels: ProtoLabel[];
  samples: ProtoSample[];
}
interface ProtoWriteRequest {
  timeseries: ProtoTimeSeries[];
}

function readVarint(buf: Buffer, pos: number): [bigint, number] {
  let result = 0n;
  let shift = 0n;
  while (pos < buf.length) {
    const b = buf[pos++];
    result |= BigInt(b & 0x7f) << shift;
    shift += 7n;
    if ((b & 0x80) === 0) break;
  }
  return [result, pos];
}

function readString(buf: Buffer, pos: number): [string, number] {
  const [len, next] = readVarint(buf, pos);
  const end = next + Number(len);
  return [buf.subarray(next, end).toString("utf8"), end];
}

function readDouble(buf: Buffer, pos: number): [number, number] {
  return [buf.readDoubleLE(pos), pos + 8];
}

function decodeLabel(buf: Buffer): ProtoLabel {
  let pos = 0;
  let name = "";
  let value = "";
  while (pos < buf.length) {
    const [tag, next] = readVarint(buf, pos);
    pos = next;
    const fieldNum = Number(tag >> 3n);
    const wireType = Number(tag & 7n);
    if (wireType === 2) {
      const [s, p] = readString(buf, pos);
      pos = p;
      if (fieldNum === 1) name = s;
      else if (fieldNum === 2) value = s;
    } else {
      break; // unexpected wire type — stop
    }
  }
  return { name, value };
}

function decodeSample(buf: Buffer): ProtoSample {
  let pos = 0;
  let value = 0;
  let timestamp = 0;
  while (pos < buf.length) {
    const [tag, next] = readVarint(buf, pos);
    pos = next;
    const fieldNum = Number(tag >> 3n);
    const wireType = Number(tag & 7n);
    if (wireType === 1 && fieldNum === 1) {
      const [v, p] = readDouble(buf, pos);
      value = v;
      pos = p;
    } else if (wireType === 0 && fieldNum === 2) {
      const [v, p] = readVarint(buf, pos);
      timestamp = Number(v);
      pos = p;
    } else {
      break;
    }
  }
  return { value, timestamp };
}

function decodeTimeSeries(buf: Buffer): ProtoTimeSeries {
  let pos = 0;
  const labels: ProtoLabel[] = [];
  const samples: ProtoSample[] = [];
  while (pos < buf.length) {
    const [tag, next] = readVarint(buf, pos);
    pos = next;
    const fieldNum = Number(tag >> 3n);
    const wireType = Number(tag & 7n);
    if (wireType === 2) {
      const [len, p2] = readVarint(buf, pos);
      pos = p2;
      const end = pos + Number(len);
      const nested = buf.subarray(pos, end);
      pos = end;
      if (fieldNum === 1) labels.push(decodeLabel(nested));
      else if (fieldNum === 2) samples.push(decodeSample(nested));
    } else {
      break;
    }
  }
  return { labels, samples };
}

function decodeWriteRequest(buf: Buffer): ProtoWriteRequest {
  let pos = 0;
  const timeseries: ProtoTimeSeries[] = [];
  while (pos < buf.length) {
    const [tag, next] = readVarint(buf, pos);
    pos = next;
    const fieldNum = Number(tag >> 3n);
    const wireType = Number(tag & 7n);
    if (wireType === 2 && fieldNum === 1) {
      const [len, p2] = readVarint(buf, pos);
      pos = p2;
      const end = pos + Number(len);
      timeseries.push(decodeTimeSeries(buf.subarray(pos, end)));
      pos = end;
    } else if (wireType === 2) {
      // skip unknown length-delimited field
      const [len, p2] = readVarint(buf, pos);
      pos = p2 + Number(len);
    } else if (wireType === 0) {
      readVarint(buf, pos); // skip varint
      break;
    } else {
      break;
    }
  }
  return { timeseries };
}

// ─── Controller ──────────────────────────────────────────────────────────────

/**
 * Prometheus remote_write ingestion endpoint.
 *
 * Receives Prometheus remote_write payloads (snappy-compressed protobuf)
 * and stores them in the `prometheus_metrics` ClickHouse table for querying
 * by the API Server and CoreDNS monitoring handlers.
 *
 * Prometheus remote_write configuration example:
 *
 *   remote_write:
 *     - url: "http://<tfo-host>/v1/prometheus/write"
 *       remote_timeout: 30s
 *       write_relabel_configs:
 *         - source_labels: [job]
 *           regex: "apiserver|coredns|node-exporter|kubelet"
 *           action: keep
 *
 * Route: POST /v2/prometheus/write  (excluded from /api/v2 global prefix)
 */
@ApiExcludeController()
@Controller("v2/prometheus")
export class PrometheusWriteController {
  private readonly logger = new Logger("PrometheusWrite");

  constructor(private readonly clickhouse: ClickHouseService) {}

  @Post("write")
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(IngestionAuthGuard)
  async write(
    @Req() req: IngestionAuthenticatedRequest,
    @Headers("content-encoding") encoding: string,
  ): Promise<void> {
    let raw: Buffer = req["rawBody"] ?? Buffer.alloc(0);

    if (!raw.length) {
      this.logger.warn("Empty prometheus remote_write body received");
      return;
    }

    // Decompress snappy if indicated by Content-Encoding or snappy frame header
    if (
      (encoding && encoding.toLowerCase().includes("snappy")) ||
      this.isSnappyFramed(raw)
    ) {
      if (!snappyjs) {
        this.logger.error(
          "Snappy-compressed body received but snappyjs is not available",
        );
        return;
      }
      try {
        // The length is declared by the sender; cap it before it is allocated.
        raw = snappyjs.uncompress(
          raw,
          MAX_UNCOMPRESSED_BYTES,
        ) as unknown as Buffer;
        raw = Buffer.isBuffer(raw)
          ? raw
          : Buffer.from(raw as unknown as Uint8Array);
      } catch (e) {
        this.logger.error(`Snappy decompression failed: ${e.message}`);
        return;
      }
    }

    // Decode protobuf WriteRequest
    let writeRequest: ProtoWriteRequest;
    try {
      writeRequest = decodeWriteRequest(raw);
    } catch (e) {
      this.logger.error(`Protobuf decode failed: ${e.message}`);
      return;
    }

    // organizationId resolved from validated API key — not from header
    const organizationId = resolveOrganizationId(req);
    const records: PrometheusMetricRecord[] = [];
    const now = Date.now();

    for (const ts of writeRequest.timeseries) {
      // Extract metric name from __name__ label
      const nameLabel = ts.labels.find((l) => l.name === "__name__");
      if (!nameLabel) continue;
      const metricName = nameLabel.value;

      // Build labels map (excluding __name__)
      const labels: Record<string, string> = {};
      for (const l of ts.labels) {
        if (l.name !== "__name__") labels[l.name] = l.value;
      }

      for (const sample of ts.samples) {
        // timestamp from Prometheus is Unix ms; fallback to now
        const tsMs = sample.timestamp > 0 ? sample.timestamp : now;
        const timestamp = new Date(tsMs)
          .toISOString()
          .replace("T", " ")
          .replace("Z", "");

        records.push({
          timestamp,
          metric_name: metricName,
          labels,
          value: sample.value,
          organization_id: organizationId,
          ingestion_source: "prometheus_remote_write",
          ingestion_time: timestamp,
        });
      }
    }

    if (records.length === 0) {
      this.logger.debug("No records extracted from WriteRequest");
      return;
    }

    try {
      await this.clickhouse.insertPrometheusMetrics(records);
      this.logger.debug(`Inserted ${records.length} Prometheus metric samples`);
    } catch (e) {
      this.logger.error(`Failed to persist Prometheus metrics: ${e.message}`);
      // Don't throw — Prometheus retries on 5xx; on error just log and return 204
    }
  }

  /** Detect Snappy framing format by magic bytes (0xff 0x06 0x00 0x00 sNaPpY) */
  private isSnappyFramed(buf: Buffer): boolean {
    return (
      buf.length > 6 &&
      buf[0] === 0xff &&
      buf[1] === 0x06 &&
      buf[2] === 0x00 &&
      buf[3] === 0x00 &&
      buf[4] === 0x73 && // 's'
      buf[5] === 0x4e // 'N'
    );
  }
}
