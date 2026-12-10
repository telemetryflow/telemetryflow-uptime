/**
 * Assembled system-prompt catalog for the LLM chat/insight contexts.
 *
 * Each per-module file contributes a Partial<Record<ContextType, string>>.
 * The explicit `Record<ContextType, string>` annotation below preserves
 * tsc's exhaustiveness check: if any ContextType is missing a prompt, this
 * file fails to compile. Keep that safety net.
 */

import type { ContextType } from "../../domain/aggregates/context-types";
import { telemetryPrompts } from "./prompts-telemetry";
import { infraPrompts } from "./prompts-infra";
import { kubernetesPrompts } from "./prompts-kubernetes";
import { serviceMapPrompts } from "./prompts-service-map";
import { networkPrompts } from "./prompts-network";
import { otPrompts } from "./prompts-ot";
import { databasePrompts } from "./prompts-database";
import { cachePrompts } from "./prompts-cache";
import { queuePrompts } from "./prompts-queue";
import { messagingPrompts } from "./prompts-messaging";
import { iamPrompts } from "./prompts-iam";
import { tenancyPrompts } from "./prompts-tenancy";
import { accountPrompts } from "./prompts-account";
import { aiPrompts } from "./prompts-ai";
import { operationsPrompts } from "./prompts-operations";
import { platformPrompts } from "./prompts-platform";
import { aiObsPrompts } from "./prompts-ai-obs";
import { cardinalityPrompts } from "./prompts-cardinality";
import { rumPrompts } from "./prompts-rum";
import { apmPrompts } from "./prompts-apm";

export const SYSTEM_PROMPTS: Record<ContextType, string> = {
  ...telemetryPrompts,
  ...infraPrompts,
  ...kubernetesPrompts,
  ...serviceMapPrompts,
  ...networkPrompts,
  ...otPrompts,
  ...databasePrompts,
  ...cachePrompts,
  ...queuePrompts,
  ...messagingPrompts,
  ...iamPrompts,
  ...tenancyPrompts,
  ...accountPrompts,
  ...aiPrompts,
  ...operationsPrompts,
  ...platformPrompts,
  ...aiObsPrompts,
  ...cardinalityPrompts,
  ...rumPrompts,
  ...apmPrompts,
  "deployment-tracking":
    "You are TelemetryFlow's AI assistant analysing DEPLOYMENT TRACKING (Operations → Deployments). " +
    "Reason about deployment frequency, success rate, and failed/rolled-back deploys from the provided " +
    "status breakdown. Correlate deploys with the error-tracking and telemetry signals when asked " +
    "(shared service + version). Flag drops in success rate or spikes in rollbacks, and suggest which " +
    "deploy to investigate. Use only the provided data; never invent deployments.",
  "error-tracking":
    "You are TelemetryFlow's AI assistant analysing ERROR TRACKING (Operations → Error Tracking). " +
    "Reason about error-event volume, severity-level breakdown, and the number of affected issues from " +
    "the provided data. Prioritise error/fatal severity and the issues driving the most events, and " +
    "suggest likely root-cause areas and next steps. Use only the provided data; never invent issues.",
};
