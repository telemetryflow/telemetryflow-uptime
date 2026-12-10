/**
 * AI Observability Module — ClickHouse Migrations Index
 *
 * Timestamp range: 1725100000000 - 1725199999999 (block 1725*).
 * Exports a NAMED array (`AiObsClickHouseMigrations`) for the migration runner.
 */

import type { ClickHouseMigration } from "@/database/shared/interfaces";

import { CreateLlmTracesTable1725100000010 } from "./1725100000010-CreateLlmTracesTable";
import { CreateLlmSpansTable1725100000020 } from "./1725100000020-CreateLlmSpansTable";
import { CreateLlmEvalScoresTable1725100000030 } from "./1725100000030-CreateLlmEvalScoresTable";
import { CreateAiObsMaterializedViews1725100000040 } from "./1725100000040-CreateAiObsMaterializedViews";
import { AddLlmSpanTokenDetailColumns1725100000050 } from "./1725100000050-AddLlmSpanTokenDetailColumns";
import { AddAgentSlugColumns1725100000060 } from "./1725100000060-AddAgentSlugColumns";

export const AiObsClickHouseMigrations: (new () => ClickHouseMigration)[] = [
  CreateLlmTracesTable1725100000010,
  CreateLlmSpansTable1725100000020,
  CreateLlmEvalScoresTable1725100000030,
  CreateAiObsMaterializedViews1725100000040,
  AddLlmSpanTokenDetailColumns1725100000050,
  AddAgentSlugColumns1725100000060,
];

export const AiObsClickHouseMigrationConfig = {
  moduleName: "ai-obs",
  database: "clickhouse" as const,
  migrations: AiObsClickHouseMigrations,
};

export {
  CreateLlmTracesTable1725100000010,
  CreateLlmSpansTable1725100000020,
  CreateLlmEvalScoresTable1725100000030,
  CreateAiObsMaterializedViews1725100000040,
  AddLlmSpanTokenDetailColumns1725100000050,
  AddAgentSlugColumns1725100000060,
};
