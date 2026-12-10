/**
 * Assembled system-prompt catalog for the LLM chat/insight contexts.
 *
 * The explicit `Record<ContextType, string>` annotation preserves tsc's
 * exhaustiveness check: if any ContextType is missing a prompt, this file
 * fails to compile. Keep that safety net.
 */

import type { ContextType } from "../../domain/aggregates/context-types";
import { uptimePrompts } from "./prompts-uptime";

export const SYSTEM_PROMPTS: Record<ContextType, string> = {
  ...uptimePrompts,
};
