/**
 * AI Context Registry — shared definition type.
 *
 * One `AiContextDef` describes a single AI-chat context (a taggable feature /
 * surface). Per-module files under `constants/ai-contexts/` export arrays of
 * these, and `index.ts` aggregates them into the `ContextType` union, the
 * metadata maps, and `getTaggableContexts()`.
 *
 * To add / edit / enable / disable a context, edit its per-module file — the
 * `enabled` flag lives here in code, next to the definition (no env vars).
 */
export interface AiContextDef {
  /** Stable key — also the `ContextType` literal. Must be unique. */
  contextType: string;
  /** Grouping module (uptime, status-page, alerts, notifications, iam, tenancy, audit, account, …). */
  module: string;
  /** Chat context-badge label (mirrors the old CONTEXT_TYPES label). */
  label: string;
  /** Short description used in the picker keyword search + tooltips. */
  description: string;
  /** Iconify icon (mdi:* / carbon:*) for the chat badge + picker. */
  icon: string;
  /**
   * Code-level enable flag. `false` hides the context from the picker
   * (`getTaggableContexts`) and signals the backend has no route yet.
   * Every currently-taggable context is `true`.
   */
  enabled: boolean;
  /**
   * Optional left-nav label override (when the nav wording differs from the
   * chat badge label). Defaults to `label`.
   */
  navLabel?: string;
  /**
   * Optional UnoCSS nav icon override (`i-mdi-*` / `i-carbon-*`). Defaults to
   * `"i-" + icon.replace(":", "-")`.
   */
  navIcon?: string;
  /**
   * Route paths that resolve to this context. NOTE: the authoritative,
   * order-sensitive route map lives in `routes.ts` (prefix-match ordering
   * matters); this field is informational only.
   */
  routeMatch?: string[];
  /** Extra search-alias terms appended to the picker's keyword string. */
  aliases?: string;
}
