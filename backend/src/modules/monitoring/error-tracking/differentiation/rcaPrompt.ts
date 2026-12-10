/**
 * RCA prompt builder (spec §14.4, Phase 4 foundation) — PURE.
 *
 * Assembles a structured root-cause-analysis prompt for the TFO-Assistant from
 * the issue, its latest event, and whatever correlated context is available
 * (suspect commit, host metrics, related logs). Every field is guarded so an
 * absent value renders "(none)" rather than leaking `undefined` into the prompt.
 */
import type { RankedCommit } from "./suspectCommits";

export interface RcaIssueInput {
  shortId?: string | null;
  title?: string | null;
  culprit?: string | null;
  level?: string | null;
}

export interface RcaFrame {
  function?: string | null;
  module?: string | null;
  filename?: string | null;
  lineno?: number | null;
  inApp?: boolean | null;
}

export interface RcaEventInput {
  exceptionType?: string | null;
  exceptionMessage?: string | null;
  handled?: boolean | null;
  release?: string | null;
  traceId?: string | null;
  host?: string | null;
  frames?: RcaFrame[];
}

export interface RcaPromptInput {
  issue: RcaIssueInput;
  event?: RcaEventInput | null;
  suspectCommits?: RankedCommit[];
  hostMetrics?: string[];
  relatedLogs?: string[];
}

const NONE = "(none)";
const v = (s: unknown): string => {
  const str = s === null || s === undefined ? "" : String(s);
  return str.trim() === "" ? NONE : str.trim();
};

function framesBlock(frames?: RcaFrame[]): string {
  const list = (frames ?? []).filter((f) => f && (f.inApp ?? true));
  if (list.length === 0) return NONE;
  return list
    .slice(0, 10)
    .map((f) => {
      const where = `${v(f.module)} · ${v(f.filename)}${f.lineno ? `:${f.lineno}` : ""}`;
      return `  - ${v(f.function)} (${where})`;
    })
    .join("\n");
}

function suspectBlock(ranked?: RankedCommit[]): string {
  if (!ranked || ranked.length === 0) return NONE;
  return ranked
    .slice(0, 3)
    .map((r) => {
      const c = r.commit;
      return `  - ${v(c.sha).slice(0, 12)} by ${v(c.author)} — ${v(c.message)} [files: ${r.matchedFiles.join(", ") || NONE}]`;
    })
    .join("\n");
}

function listBlock(lines?: string[]): string {
  const clean = (lines ?? []).map((l) => String(l).trim()).filter(Boolean);
  if (clean.length === 0) return NONE;
  return clean.slice(0, 20).map((l) => `  - ${l}`).join("\n");
}

export function buildRcaPrompt(input: RcaPromptInput): string {
  const { issue, event } = input;
  return [
    "You are TFO-Assistant. Produce a concise root-cause analysis for this error issue.",
    "Base the analysis ONLY on the evidence below; do not invent stack frames, commits or metrics.",
    "",
    "## Issue",
    `- ID: ${v(issue.shortId)}`,
    `- Title: ${v(issue.title)}`,
    `- Culprit: ${v(issue.culprit)}`,
    `- Level: ${v(issue.level)}`,
    "",
    "## Latest event",
    `- Exception: ${v(event?.exceptionType)}: ${v(event?.exceptionMessage)}`,
    `- Handled: ${event?.handled === undefined || event?.handled === null ? NONE : String(event.handled)}`,
    `- Release: ${v(event?.release)}`,
    `- Trace: ${v(event?.traceId)}`,
    `- Host: ${v(event?.host)}`,
    "",
    "## In-app stack",
    framesBlock(event?.frames),
    "",
    "## Suspect commits",
    suspectBlock(input.suspectCommits),
    "",
    "## Host metrics at the time",
    listBlock(input.hostMetrics),
    "",
    "## Related logs",
    listBlock(input.relatedLogs),
    "",
    "## Task",
    "1. State the most likely root cause in 1-2 sentences.",
    "2. Point to the specific frame/commit that supports it.",
    "3. Suggest one concrete next step. Keep the whole answer under 120 words.",
  ].join("\n");
}
