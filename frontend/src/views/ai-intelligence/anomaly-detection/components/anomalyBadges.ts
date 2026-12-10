export interface RuleTemplate {
  id: string;
  name: string;
  description: string;
  signalType: "metric" | "log" | "trace";
  detectionMethod: "zscore" | "iqr";
  metricName: string;
  category: string;
  warningSigma: number;
  criticalSigma: number;
  tags: string[];
}

// Badge style helpers
export const stateColors: Record<string, { bg: string; color: string }> = {
  active: { bg: "#22c55e", color: "#fff" },
  initializing: { bg: "#3b82f6", color: "#fff" },
  "baseline-stale": { bg: "#f59e0b", color: "#fff" },
  error: { bg: "#ef4444", color: "#fff" },
};
export const baselineColors: Record<string, { bg: string; color: string }> = {
  ready: { bg: "#22c55e22", color: "#16a34a" },
  computing: { bg: "#3b82f622", color: "#2563eb" },
  pending: { bg: "#f59e0b22", color: "#d97706" },
  failed: { bg: "#ef444422", color: "#dc2626" },
};
export const signalColors: Record<string, string> = {
  metric: "#3b82f6",
  log: "#f59e0b",
  trace: "#8b5cf6",
};

export const bs = (
  bg: string,
  color: string,
  extra: Record<string, string> = {},
) => ({
  display: "inline-flex",
  alignItems: "center",
  padding: "3px 10px",
  borderRadius: "4px",
  fontSize: "0.72rem",
  fontWeight: "600",
  backgroundColor: bg,
  color,
  textTransform: "uppercase",
  whiteSpace: "nowrap",
  ...extra,
});
