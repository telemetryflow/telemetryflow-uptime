/**
 * Stat-card tone resolution — maps a semantic state (status / severity /
 * priority / log level) to ONE colour that drives the card chrome (rail, icon
 * tile, badge, dot, delta pill, background graph) plus a default badge label.
 *
 * Colours are the real TFO tokens:
 *   status    success #22c55e · error #ef4444 · warning #f59e0b · info #06b6d4 · neutral #6b7280 · maintenance #8b5cf6
 *   severity  critical #ef4444 · high #f97316 · medium #f59e0b · low #06b6d4 · info #6b7280
 *   priority  p1 #ef4444 · p2 #f97316 · p3 #f59e0b · p4 #22c55e · p5 #6b7280
 *   logLevel  trace #94a3b8 · debug #60a5fa · info #22c55e · warn #f59e0b · error #ef4444 · fatal #7c3aed
 */

export type StatusKey = "success" | "error" | "warning" | "info" | "neutral" | "maintenance";
export type SeverityKey = "critical" | "high" | "medium" | "low" | "info";
export type PriorityKey = "p1" | "p2" | "p3" | "p4" | "p5";
export type LogLevelKey = "trace" | "debug" | "info" | "warn" | "error" | "fatal";

/**
 * General-purpose NAMED colour palette (30 tones) for cases that fall OUTSIDE
 * the semantic status/severity/priority/logLevel sets — e.g. per-category,
 * per-environment, per-tenant, or decorative colouring. Values are the real
 * TFO brand tokens plus a Tailwind-500 derived spectrum so every card can pick
 * a distinct, theme-safe hue by name (`color="teal"`) instead of a raw hex.
 */
export type PaletteKey =
  | "slate" | "gray" | "zinc" | "stone"
  | "red" | "orange" | "amber" | "yellow" | "lime"
  | "green" | "emerald" | "teal" | "cyan" | "sky"
  | "blue" | "indigo" | "violet" | "purple" | "fuchsia"
  | "pink" | "rose"
  | "brand" | "accent" | "mint" | "bronze" | "crimson"
  | "forest" | "ocean" | "grape" | "coral";

export const STATUS_TONES: Record<StatusKey, string> = {
  success: "#22c55e",
  error: "#ef4444",
  warning: "#f59e0b",
  info: "#06b6d4",
  neutral: "#6b7280",
  maintenance: "#8b5cf6",
};

export const SEVERITY_TONES: Record<SeverityKey, string> = {
  critical: "#ef4444",
  high: "#f97316",
  medium: "#f59e0b",
  low: "#06b6d4",
  info: "#6b7280",
};

export const PRIORITY_TONES: Record<PriorityKey, string> = {
  p1: "#ef4444",
  p2: "#f97316",
  p3: "#f59e0b",
  p4: "#22c55e",
  p5: "#6b7280",
};

export const LOG_LEVEL_TONES: Record<LogLevelKey, string> = {
  trace: "#94a3b8",
  debug: "#60a5fa",
  info: "#22c55e",
  warn: "#f59e0b",
  error: "#ef4444",
  fatal: "#7c3aed",
};

/** 30 named general-purpose tones (brand tokens + Tailwind-500 spectrum). */
export const PALETTE_TONES: Record<PaletteKey, string> = {
  // neutrals
  slate: "#64748b",
  gray: "#6b7280",
  zinc: "#71717a",
  stone: "#78716c",
  // warm
  red: "#ef4444",
  orange: "#f97316",
  amber: "#f59e0b",
  yellow: "#eab308",
  lime: "#84cc16",
  // greens
  green: "#22c55e",
  emerald: "#10b981",
  teal: "#14b8a6",
  cyan: "#06b6d4",
  sky: "#0ea5e9",
  // blues / purples
  blue: "#3b82f6",
  indigo: "#6366f1",
  violet: "#8b5cf6",
  purple: "#a855f7",
  fuchsia: "#d946ef",
  // pinks
  pink: "#ec4899",
  rose: "#f43f5e",
  // TFO + extended
  brand: "#0d9488",
  accent: "#646cff",
  mint: "#2dd4bf",
  bronze: "#b45309",
  crimson: "#dc2626",
  forest: "#16a34a",
  ocean: "#0284c7",
  grape: "#7c3aed",
  coral: "#fb7185",
};

/** Keys of the named palette, for pickers/validation. */
export const PALETTE_KEYS = Object.keys(PALETTE_TONES) as PaletteKey[];

const STATUS_LABELS: Record<StatusKey, string> = {
  success: "Success",
  error: "Error",
  warning: "Warning",
  info: "Info",
  neutral: "Default",
  maintenance: "Maintenance",
};
const SEVERITY_LABELS: Record<SeverityKey, string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
  info: "Info",
};
const LOG_LEVEL_LABELS: Record<LogLevelKey, string> = {
  trace: "Trace",
  debug: "Debug",
  info: "Info",
  warn: "Warn",
  error: "Error",
  fatal: "Fatal",
};

export interface ToneInput {
  /** Explicit colour (CSS value) — highest precedence. Colours value + chrome. */
  tone?: string;
  status?: StatusKey;
  severity?: SeverityKey;
  priority?: PriorityKey;
  logLevel?: LogLevelKey;
  /**
   * Named general-purpose palette tone (lowest precedence). Applied to the
   * CHROME ONLY (rail / icon tile / dot / badge / graph) — it never recolours
   * the big value, so the number stays legible against the theme regardless of
   * which hue is picked.
   */
  color?: PaletteKey;
}

export interface ResolvedTone {
  /** Resolved chrome colour, or undefined to fall back to the accent/theme. */
  color?: string;
  /** Default badge label for the state (undefined when none applies). */
  badge?: string;
  /**
   * When true, `color` must tint the CHROME only and NOT the big value — used
   * for the generic named palette so an arbitrary hue can never make the value
   * unreadable. Semantic tones (status/severity/priority/logLevel) and an
   * explicit `tone` omit this, so they keep colouring the value as before.
   */
  chromeOnly?: boolean;
}

/**
 * Resolve a card's tone colour + default badge from its semantic props.
 * Precedence: explicit tone → status → severity → priority → logLevel → color.
 * Only the generic `color` palette is chrome-only (keeps the value legible).
 */
export function resolveTone(input: ToneInput): ResolvedTone {
  if (input.tone) return { color: input.tone };
  if (input.status) return { color: STATUS_TONES[input.status], badge: STATUS_LABELS[input.status] };
  if (input.severity)
    return { color: SEVERITY_TONES[input.severity], badge: SEVERITY_LABELS[input.severity] };
  if (input.priority)
    return { color: PRIORITY_TONES[input.priority], badge: input.priority.toUpperCase() };
  if (input.logLevel)
    return { color: LOG_LEVEL_TONES[input.logLevel], badge: LOG_LEVEL_LABELS[input.logLevel] };
  if (input.color) return { color: PALETTE_TONES[input.color], chromeOnly: true };
  return {};
}
