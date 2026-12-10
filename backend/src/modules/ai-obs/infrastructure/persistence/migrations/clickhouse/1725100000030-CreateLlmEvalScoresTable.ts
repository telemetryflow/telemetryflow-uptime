import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * AI Observability — LLM eval scores (raw).
 *
 * One row per (evaluator, example) score produced by a code-based or
 * LLM-as-a-Judge eval run. Aggregate PG state lives in `aiobs_eval_results`;
 * this high-volume per-example score stream is stored in ClickHouse and rolled
 * up daily by `llm_eval_scores_mv`. Rows are traceable back to their source
 * trace/span for the failing-examples drawer.
 */
export class CreateLlmEvalScoresTable1725100000030 extends BaseClickHouseMigration {
  name = "CreateLlmEvalScoresTable1725100000030";
  moduleName = "ai-obs";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating llm_eval_scores table in ClickHouse...");
    await client.command({
      query: `
        CREATE TABLE IF NOT EXISTS ${database}.llm_eval_scores (
          eval_id         String,
          evaluation_id   String,
          organization_id String,
          tenant_id       String DEFAULT '',
          trace_id        String DEFAULT '',
          span_id         String DEFAULT '',
          example_id      String DEFAULT '',
          evaluator_name  LowCardinality(String),
          label           LowCardinality(String) DEFAULT '',
          score           Float64 DEFAULT 0,
          passed          UInt8 DEFAULT 0,
          explanation     String DEFAULT '',
          timestamp       DateTime64(3),
          INDEX idx_org_eval (organization_id, evaluation_id, timestamp) TYPE minmax GRANULARITY 1
        ) ENGINE = MergeTree()
        PARTITION BY toYYYYMMDD(timestamp)
        ORDER BY (organization_id, evaluation_id, evaluator_name, timestamp)
        TTL toDateTime(timestamp) + INTERVAL 30 DAY
      `,
    });
    this.log("llm_eval_scores table created successfully");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await client.command({
      query: `DROP TABLE IF EXISTS ${database}.llm_eval_scores`,
    });
    this.log("llm_eval_scores table dropped");
  }
}
