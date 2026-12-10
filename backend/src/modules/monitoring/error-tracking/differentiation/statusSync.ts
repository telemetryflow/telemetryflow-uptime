/**
 * Two-way status sync mapping (spec §14.4, Phase 4 foundation) — PURE.
 *
 * Maps TFO issue state ↔ Sentry issue status. Only the mapping is implemented
 * here; the actual push/pull to Sentry (and Jira) is a deferred follow-up.
 *
 * Sentry statuses: unresolved | resolved | ignored (a.k.a. "muted" in older
 * payloads). TFO states: unresolved | resolved | ignored | regressed | archived.
 */
export type SentryStatus = "unresolved" | "resolved" | "ignored";
export type TfoIssueState =
  | "unresolved"
  | "resolved"
  | "ignored"
  | "regressed"
  | "archived";

/** TFO → Sentry. regressed is "unresolved" in Sentry; archived maps to ignored. */
export function tfoStateToSentryStatus(state: TfoIssueState): SentryStatus {
  switch (state) {
    case "resolved":
      return "resolved";
    case "ignored":
    case "archived":
      return "ignored";
    case "regressed":
    case "unresolved":
    default:
      return "unresolved";
  }
}

/** Sentry → TFO. "muted" is accepted as an alias for "ignored". */
export function sentryStatusToTfoState(status: string): TfoIssueState {
  switch (String(status).toLowerCase()) {
    case "resolved":
      return "resolved";
    case "ignored":
    case "muted":
      return "ignored";
    case "unresolved":
    default:
      return "unresolved";
  }
}
