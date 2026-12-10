import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * Fix traces.span_kind Enum8 — add 'UNSPECIFIED' = 0.
 *
 * The original migration (1704240000004) created span_kind as:
 *   Enum8('INTERNAL' = 1, 'SERVER' = 2, 'CLIENT' = 3, 'PRODUCER' = 4, 'CONSUMER' = 5)
 *
 * The OTLP spec defines Span.SpanKind as:
 *   0 = SPAN_KIND_UNSPECIFIED  ← MISSING from the original Enum8
 *   1 = INTERNAL
 *   2 = SERVER
 *   3 = CLIENT
 *   4 = PRODUCER
 *   5 = CONSUMER
 *
 * Auto-instrumentation libraries (Node.js, Java, Python, Go) frequently emit
 * spans with kind=0 (UNSPECIFIED) for internal/utility operations. Without
 * 'UNSPECIFIED' in the Enum8, ClickHouse rejects the ENTIRE insert batch:
 *
 *   Cannot parse string 'UNSPECIFIED' as Enum8(...)
 *
 * This causes ALL trace inserts to fail silently (the error is caught and
 * logged in OtlpIngestController), leaving the traces table empty — which
 * in turn breaks Heatmap, Latency, Correlation, Exemplars, and span_metrics.
 *
 * This migration extends the Enum8 to include 'UNSPECIFIED' = 0, matching
 * the OTLP specification exactly. Existing rows are unaffected.
 */
export class FixTracesSpanKindEnum1704240000012 extends BaseClickHouseMigration {
  name = "FixTracesSpanKindEnum1704240000012";
  moduleName = "core";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Fixing traces.span_kind Enum8 — adding UNSPECIFIED = 0...");

    await client.command({
      query: `
        ALTER TABLE ${database}.traces
          MODIFY COLUMN span_kind
          Enum8('UNSPECIFIED' = 0, 'INTERNAL' = 1, 'SERVER' = 2, 'CLIENT' = 3, 'PRODUCER' = 4, 'CONSUMER' = 5)
      `,
    });

    this.log("traces.span_kind Enum8 fixed — UNSPECIFIED = 0 added.");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Reverting traces.span_kind Enum8 — removing UNSPECIFIED...");

    await client.command({
      query: `
        ALTER TABLE ${database}.traces
          MODIFY COLUMN span_kind
          Enum8('INTERNAL' = 1, 'SERVER' = 2, 'CLIENT' = 3, 'PRODUCER' = 4, 'CONSUMER' = 5)
      `,
    });

    this.log("traces.span_kind Enum8 reverted.");
  }
}
