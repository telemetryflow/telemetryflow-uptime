/**
 * AI Observability Module — ClickHouse Seeds Index
 *
 * Exports a NAMED array (`AiObsClickHouseSeeds`) for the ClickHouse seed runner.
 */

import type { ClickHouseSeed } from "@/database/shared/interfaces";
import { SeedAiObsDemoCH1725300000020 } from "./1725300000020-seed-ai-obs-demo-ch";

export const AiObsClickHouseSeeds: (new () => ClickHouseSeed)[] = [
  SeedAiObsDemoCH1725300000020,
];

export { SeedAiObsDemoCH1725300000020 };
