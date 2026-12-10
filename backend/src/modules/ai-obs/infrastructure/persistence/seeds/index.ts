/**
 * AI Observability Module — PostgreSQL Seeds Index
 *
 * Exports a NAMED array (`AiObsSeeds`) for the PostgreSQL seed runner.
 */

import type { PostgresSeed } from "@/database/shared/interfaces";
import { SeedAiObsDemo1725300000010 } from "./1725300000010-seed-ai-obs-demo";

export const AiObsSeeds: (new () => PostgresSeed)[] = [
  SeedAiObsDemo1725300000010,
];

export { SeedAiObsDemo1725300000010 };
