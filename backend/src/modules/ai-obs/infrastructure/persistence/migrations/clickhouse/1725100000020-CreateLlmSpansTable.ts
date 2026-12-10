import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * AI Observability — LLM spans (OpenInference-normalized).
 *
 * One row per span within a trace. `span_kind` follows OpenInference semantics
 * (LLM / TOOL / RETRIEVER / AGENT / CHAIN). Prompt/completion payloads are
 * stored ONLY as redacted previews (`prompt_summary` / `completion_summary`);
 * full/masked structured attributes live in `attributes` (JSON as String).
 * `usage_row_id` references the `llm_usage` accounting ledger to avoid double
 * counting cost (one source of truth per call).
 */
export class CreateLlmSpansTable1725100000020 extends BaseClickHouseMigration {
  name = "CreateLlmSpansTable1725100000020";
  moduleName = "ai-obs";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating llm_spans table in ClickHouse...");
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.llm_spans (
          span_id            String,
          trace_id           String,
          parent_span_id     String DEFAULT '',
          organization_id    String,
          tenant_id          String DEFAULT '',
          span_kind          LowCardinality(String) DEFAULT 'LLM',
          name               String DEFAULT '',
          model_id           LowCardinality(String) DEFAULT '',
          provider_type      LowCardinality(String) DEFAULT '',
          prompt_tokens      UInt64 DEFAULT 0,
          completion_tokens  UInt64 DEFAULT 0,
          total_tokens       UInt64 DEFAULT 0,
          latency_ms         Float64 DEFAULT 0,
          status_code        LowCardinality(String) DEFAULT 'ok',
          error_type         LowCardinality(String) DEFAULT '',
          cost_estimate      Float64 DEFAULT 0,
          attributes         String DEFAULT '',
          prompt_summary     String DEFAULT '',
          completion_summary String DEFAULT '',
          usage_row_id       String DEFAULT '',
          timestamp          DateTime64(3),
          INDEX idx_org_time (organization_id, timestamp) TYPE minmax GRANULARITY 1,
          INDEX idx_model model_id TYPE bloom_filter GRANULARITY 1
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (organization_id, trace_id, span_id, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
      `,
    });
    this.log("llm_spans table created successfully");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.llm_spans`,
    });
    this.log("llm_spans table dropped");
  }
}
