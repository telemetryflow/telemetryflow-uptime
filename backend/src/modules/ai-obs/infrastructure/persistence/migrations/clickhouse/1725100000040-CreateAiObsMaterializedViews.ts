import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * AI Observability — rollup materialized views.
 *
 * - llm_traces_hourly_mv       : hourly trace volume / tokens / cost / latency
 * - llm_spans_model_daily_mv   : daily per-model span volume / tokens / cost / errors
 * - llm_eval_scores_mv         : daily per-evaluator score aggregate + pass rate
 *
 * All use AggregatingMergeTree with *State combinators; read with the matching
 * *Merge combinators. 90-day TTL on rollups (raw tables are 30-day).
 */
export class CreateAiObsMaterializedViews1725100000040 extends BaseClickHouseMigration {
  name = "CreateAiObsMaterializedViews1725100000040";
  moduleName = "ai-obs";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Creating AI-Obs materialized views...");

    if (!(await this.viewExists(client, database, "llm_traces_hourly_mv"))) {
      await client.command({
        query: `
          CREATE MATERIALIZED VIEW ${database}.llm_traces_hourly_mv
          ENGINE = AggregatingMergeTree()
          PARTITION BY toYYYYMM(hour)
          ORDER BY (organization_id, kind, status_code, hour)
          TTL hour + INTERVAL 90 DAY
          AS SELECT
            toStartOfHour(timestamp) AS hour,
            organization_id,
            kind,
            status_code,
            countState() AS trace_count,
            sumState(total_tokens) AS total_tokens_sum,
            sumState(input_tokens) AS input_tokens_sum,
            sumState(output_tokens) AS output_tokens_sum,
            sumState(cost_estimate) AS cost_estimate_sum,
            avgState(latency_ms) AS latency_ms_avg,
            quantileState(0.95)(latency_ms) AS latency_ms_p95
          FROM ${database}.llm_traces
          GROUP BY hour, organization_id, kind, status_code
        `,
      });
      this.log("Created materialized view: llm_traces_hourly_mv");
    }

    if (!(await this.viewExists(client, database, "llm_spans_model_daily_mv"))) {
      await client.command({
        query: `
          CREATE MATERIALIZED VIEW ${database}.llm_spans_model_daily_mv
          ENGINE = AggregatingMergeTree()
          PARTITION BY toYYYYMM(day)
          ORDER BY (organization_id, provider_type, model_id, span_kind, day)
          TTL day + INTERVAL 90 DAY
          AS SELECT
            toStartOfDay(timestamp) AS day,
            organization_id,
            provider_type,
            model_id,
            span_kind,
            countState() AS span_count,
            sumState(prompt_tokens) AS prompt_tokens_sum,
            sumState(completion_tokens) AS completion_tokens_sum,
            sumState(total_tokens) AS total_tokens_sum,
            sumState(cost_estimate) AS cost_estimate_sum,
            avgState(latency_ms) AS latency_ms_avg,
            quantileState(0.95)(latency_ms) AS latency_ms_p95,
            countIfState(status_code = 'error') AS error_count
          FROM ${database}.llm_spans
          GROUP BY day, organization_id, provider_type, model_id, span_kind
        `,
      });
      this.log("Created materialized view: llm_spans_model_daily_mv");
    }

    if (!(await this.viewExists(client, database, "llm_eval_scores_mv"))) {
      await client.command({
        query: `
          CREATE MATERIALIZED VIEW ${database}.llm_eval_scores_mv
          ENGINE = AggregatingMergeTree()
          PARTITION BY toYYYYMM(day)
          ORDER BY (organization_id, evaluation_id, evaluator_name, label, day)
          TTL day + INTERVAL 90 DAY
          AS SELECT
            toStartOfDay(timestamp) AS day,
            organization_id,
            evaluation_id,
            evaluator_name,
            label,
            countState() AS score_count,
            avgState(score) AS score_avg,
            sumState(passed) AS passed_sum
          FROM ${database}.llm_eval_scores
          GROUP BY day, organization_id, evaluation_id, evaluator_name, label
        `,
      });
      this.log("Created materialized view: llm_eval_scores_mv");
    }

    this.log("AI-Obs materialized views created successfully");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    await this.dropViewIfExists(client, database, "llm_eval_scores_mv");
    await this.dropViewIfExists(client, database, "llm_spans_model_daily_mv");
    await this.dropViewIfExists(client, database, "llm_traces_hourly_mv");
    this.log("AI-Obs materialized views dropped");
  }
}
