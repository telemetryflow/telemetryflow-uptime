import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * AI Observability — LLM traces (agent run / conversation / chain).
 *
 * One row per top-level AI trace. A trace groups the spans emitted during an
 * agent run or a chat conversation. Prompt/completion payloads are NOT stored
 * here — only aggregate token / cost / latency accounting plus a masked
 * `attributes` JSON blob (stored as String; use simpleJSONExtract* at query
 * time — JSONExtract* is unsupported on this CH build).
 */
export class CreateLlmTracesTable1725100000010 extends BaseClickHouseMigration {
  name = "CreateLlmTracesTable1725100000010";
  moduleName = "ai-obs";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating llm_traces table in ClickHouse...");
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.llm_traces (
          trace_id         String,
          organization_id  String,
          tenant_id        String DEFAULT '',
          name             String DEFAULT '',
          kind             LowCardinality(String) DEFAULT 'chain',
          status_code      LowCardinality(String) DEFAULT 'ok',
          latency_ms       Float64 DEFAULT 0,
          total_tokens     UInt64 DEFAULT 0,
          input_tokens     UInt64 DEFAULT 0,
          output_tokens    UInt64 DEFAULT 0,
          span_count       UInt32 DEFAULT 0,
          cost_estimate    Float64 DEFAULT 0,
          user_id          String DEFAULT '',
          session_id       String DEFAULT '',
          attributes       String DEFAULT '',
          timestamp        DateTime64(3),
          INDEX idx_org_time (organization_id, timestamp) TYPE minmax GRANULARITY 1,
          INDEX idx_session session_id TYPE bloom_filter GRANULARITY 1
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (organization_id, trace_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
      `,
    });
    this.log("llm_traces table created successfully");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.llm_traces`,
    });
    this.log("llm_traces table dropped");
  }
}
