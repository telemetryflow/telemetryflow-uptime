import { ClickHouseClient } from "@clickhouse/client";
import { BaseClickHouseMigration } from "@/database/shared/BaseClickHouseMigration";

/**
 * AI Observability — `agent_slug` attribution column (additive).
 *
 * Adds a logical-agent slug to `${database}.llm_spans` and `${database}.llm_traces`
 * so AI activity (requests / errors / latency / cost) can be attributed to a
 * registered AI agent (PG `aiobs_registered_agents.slug`) and the per-agent trend
 * panel on `/signals/ai-obs/agents` can filter by it.
 *
 * The column is NOT part of either MergeTree ORDER BY sort key
 * (llm_spans: organization_id, trace_id, span_id, timestamp;
 *  llm_traces: organization_id, trace_id, timestamp), so
 * `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` is safe + idempotent on the live
 * tables (no key rewrite, no CANNOT_UPDATE_COLUMN). Existing rows default to ''.
 *
 * Attribution is FORWARD-ONLY: historical rows keep '' (unattributed). The span
 * write path stamps the slug when the emitting context is a known registered
 * agent; a blank slug means "not attributed to a specific agent".
 */
export class AddAgentSlugColumns1725100000060 extends BaseClickHouseMigration {
  name = "AddAgentSlugColumns1725100000060";
  moduleName = "ai-obs";

  async up(client: ClickHouseClient, database: string): Promise<void> {
    this.log("Adding agent_slug to llm_spans + llm_traces...");
    await this.addColumnIfNotExists(
      client,
      database,
      "llm_spans",
      "agent_slug",
      "LowCardinality(String) DEFAULT ''",
    );
    await this.addColumnIfNotExists(
      client,
      database,
      "llm_traces",
      "agent_slug",
      "LowCardinality(String) DEFAULT ''",
    );
    this.log("agent_slug columns ready");
  }

  async down(client: ClickHouseClient, database: string): Promise<void> {
    for (const table of ["llm_spans", "llm_traces"]) {
      await client.command({
        query: `ALTER TABLE ${database}.${table} DROP COLUMN IF EXISTS agent_slug`,
      });
    }
    this.log("agent_slug columns dropped");
  }
}
