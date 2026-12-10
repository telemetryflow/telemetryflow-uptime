/**
 * AI Context Registry — aggregator.
 *
 * Single source of truth for the AI-chat context catalog. Per-module files
 * (`contexts-<module>.ts`) each export a `readonly AiContextDef[]`; this file
 * concatenates them and derives EVERYTHING downstream:
 *   - the `ContextType` literal union (via `keyof`-style `[number]["contextType"]`)
 *   - the `CONTEXT_TYPES` metadata map (label / icon / description)
 *   - the label + icon lookups (`getContextLabel` / `getContextIcon`)
 *   - the picker keyword search + `getTaggableContexts()` (enabled contexts only)
 *
 * To add / edit / enable / disable a context, edit its per-module file. The
 * `enabled` flag lives in code next to each definition (no env vars, no config).
 */
import type { AiContextDef } from "./types";
import { telemetryContexts } from "./contexts-telemetry";
import { infraContexts } from "./contexts-infra";
import { serviceMapContexts } from "./contexts-service-map";
import { kubernetesContexts } from "./contexts-kubernetes";
import { networkContexts } from "./contexts-network";
import { otContexts } from "./contexts-ot";
import { databaseContexts } from "./contexts-database";
import { cacheContexts } from "./contexts-cache";
import { queueContexts } from "./contexts-queue";
import { pubsubContexts } from "./contexts-pubsub";
import { messagingContexts } from "./contexts-messaging";
import { iamContexts } from "./contexts-iam";
import { tenancyContexts } from "./contexts-tenancy";
import { accountContexts } from "./contexts-account";
import { aiContexts } from "./contexts-ai";
import { operationsContexts } from "./contexts-operations";
import { platformContexts } from "./contexts-platform";
import { aiObsContexts } from "./contexts-ai-obs";
import { cardinalityContexts } from "./contexts-cardinality";
import { rumContexts } from "./contexts-rum";
import { apmContexts } from "./contexts-apm";

export type { AiContextDef } from "./types";
export { ROUTE_CONTEXT_MAP, resolveContextFromPath } from "./routes";

/**
 * The full context catalog. Order groups by module (cosmetic — the picker
 * sorts alphabetically). Every entry retains its literal `contextType` (each
 * module array is `as const`), so the union below stays a strict literal union.
 */
export const AI_CONTEXTS = [
  ...telemetryContexts,
  ...infraContexts,
  ...serviceMapContexts,
  ...kubernetesContexts,
  ...networkContexts,
  ...otContexts,
  ...databaseContexts,
  ...cacheContexts,
  ...queueContexts,
  ...pubsubContexts,
  ...messagingContexts,
  ...iamContexts,
  ...tenancyContexts,
  ...accountContexts,
  ...aiContexts,
  ...operationsContexts,
  ...platformContexts,
  ...aiObsContexts,
  ...cardinalityContexts,
  ...rumContexts,
  ...apmContexts,
];

/** Strict literal union of every context key (enabled AND disabled). */
export type ContextType = (typeof AI_CONTEXTS)[number]["contextType"];

/**
 * Same entries typed as the (wider) `AiContextDef` shape, so optional fields
 * (`navLabel`/`navIcon`/`aliases`) are accessible when building the maps. The
 * literal `AI_CONTEXTS` above stays the source for the `ContextType` union.
 */
const ALL_CONTEXTS: readonly AiContextDef[] = AI_CONTEXTS;

interface ContextMeta {
  label: string;
  icon: string;
  description: string;
}

/** Chat context-badge metadata map (label / icon / description). */
export const CONTEXT_TYPES = ALL_CONTEXTS.reduce((acc, def) => {
  acc[def.contextType as ContextType] = {
    label: def.label,
    icon: def.icon,
    description: def.description,
  };
  return acc;
}, {} as Record<ContextType, ContextMeta>);

/** Derive the UnoCSS nav icon from the iconify icon when no override is set. */
function deriveNavIcon(icon: string): string {
  return "i-" + icon.replace(":", "-");
}

const NAV_LABELS = ALL_CONTEXTS.reduce((acc, def) => {
  acc[def.contextType as ContextType] = def.navLabel ?? def.label;
  return acc;
}, {} as Record<ContextType, string>);

const NAV_ICONS = ALL_CONTEXTS.reduce((acc, def) => {
  acc[def.contextType as ContextType] = def.navIcon ?? deriveNavIcon(def.icon);
  return acc;
}, {} as Record<ContextType, string>);

/** Left-nav / chip label for a context (falls back to "Dashboard"). */
export function getContextLabel(contextType: ContextType): string {
  return NAV_LABELS[contextType] || "Dashboard";
}

/** UnoCSS icon class for a context (falls back to the dashboard icon). */
export function getContextIcon(contextType: ContextType): string {
  return NAV_ICONS[contextType] || "i-mdi-view-dashboard";
}

// ── Picker keyword search ────────────────────────────────────────────────────

/** A side-menu feature that can be tagged as an AI query context. */
export interface TaggableContext {
  contextType: ContextType;
  label: string;
  icon: string;
  /**
   * Lower-cased searchable text: label + description + synonyms/aliases and the
   * side-menu terminology (e.g. "kubernetes" for the K8S tags, "database" for
   * the DB tags). Lets the picker's search match how features are named in the
   * left nav, not just the short badge label.
   */
  keywords: string;
}

/**
 * Per-context explicit search aliases (built from each def's `aliases`) for
 * abbreviations and side-menu wording that the label/description alone miss.
 */
export const CONTEXT_SEARCH_ALIASES: Partial<Record<ContextType, string>> =
  ALL_CONTEXTS.reduce((acc, def) => {
    if (def.aliases) acc[def.contextType as ContextType] = def.aliases;
    return acc;
  }, {} as Partial<Record<ContextType, string>>);

/**
 * Prefix/group synonym rules — appended to a context's searchable keywords so
 * a search using the left-nav domain word finds every feature in that domain
 * (e.g. "kubernetes" finds all "K8S …" tags, "database" finds "DB …" tags).
 */
const CONTEXT_SYNONYM_RULES: Array<{
  test: (ct: ContextType) => boolean;
  extra: string;
}> = [
  { test: (ct) => ct.startsWith("kubernetes"), extra: "kubernetes k8s cluster container orchestration workload" },
  { test: (ct) => ct.startsWith("db-monitoring"), extra: "database db sql query engine" },
  { test: (ct) => ct.startsWith("cache-monitoring"), extra: "cache caching in-memory" },
  {
    test: (ct) =>
      ct.startsWith("queueing-monitoring") ||
      ct.startsWith("messaging-monitoring") ||
      ct.startsWith("pubsub-monitoring"),
    extra: "queue queueing messaging streaming broker pubsub nats",
  },
  {
    test: (ct) => ct.startsWith("network") || ct === "net-inventory",
    extra: "network networking",
  },
  { test: (ct) => ct.startsWith("ot-"), extra: "ot operational technology industrial scada plc rtu hmi ics purdue" },
  { test: (ct) => ct.startsWith("iam"), extra: "iam identity access management rbac permission role user" },
  { test: (ct) => ct.startsWith("infra"), extra: "infrastructure infra host server vm compute" },
  { test: (ct) => ct.startsWith("tenancy"), extra: "tenancy tenant organization workspace multi-tenant region" },
  { test: (ct) => ct.startsWith("account"), extra: "account profile personal" },
  {
    test: (ct) =>
      ct.startsWith("alert") ||
      ct === "incidents" ||
      ct === "operations-events" ||
      ct === "rca-reports" ||
      ct === "postmortems",
    extra: "alert alerting incident operations irm on-call",
  },
];

/** Build the lower-cased searchable keyword string for one context. */
function buildContextKeywords(
  contextType: ContextType,
  label: string,
  description: string,
): string {
  const parts = [label, description];
  const alias = CONTEXT_SEARCH_ALIASES[contextType];
  if (alias) parts.push(alias);
  for (const rule of CONTEXT_SYNONYM_RULES) {
    if (rule.test(contextType)) parts.push(rule.extra);
  }
  return parts.join(" ").toLowerCase();
}

/**
 * Build the list of taggable contexts from the registry.
 *
 * Only contexts with `enabled !== false` are offered by the picker. Label +
 * icon come from the badge metadata so the picker mirrors the chat context
 * badge. `keywords` carries side-menu terminology + aliases so search matches
 * how features are named in the left nav. Results are sorted alphabetically.
 */
export function getTaggableContexts(): TaggableContext[] {
  return ALL_CONTEXTS.filter((def) => def.enabled !== false)
    .map((def) => ({
      contextType: def.contextType as ContextType,
      label: def.label,
      icon: def.icon,
      keywords: buildContextKeywords(
        def.contextType as ContextType,
        def.label,
        def.description,
      ),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export type { ContextMeta };
