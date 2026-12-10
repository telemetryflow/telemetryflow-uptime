/**
 * Shared QAN engine metadata — single source for the Engine table column
 * (colored tag + brand glyph), the detail drawer status banner, and header
 * badges. Used by QANView + QANDetailDrawer.
 */
export interface QanEngineMeta {
  variant: "success" | "info" | "warning" | "default" | "error";
  icon: string;
  banner: { bg: string; color: string; border: string };
}

export const QAN_ENGINE_META: Record<string, QanEngineMeta> = {
  mysql: {
    variant: "success",
    icon: "simple-icons:mysql",
    banner: { bg: "rgba(34, 197, 94, 0.12)", color: "#16a34a", border: "rgba(34, 197, 94, 0.3)" },
  },
  mariadb: {
    variant: "success",
    icon: "simple-icons:mariadb",
    banner: { bg: "rgba(34, 197, 94, 0.12)", color: "#16a34a", border: "rgba(34, 197, 94, 0.3)" },
  },
  percona: {
    variant: "warning",
    icon: "simple-icons:mysql", // percona = MySQL fork, no dedicated glyph
    banner: { bg: "rgba(245, 158, 11, 0.12)", color: "#d97706", border: "rgba(245, 158, 11, 0.3)" },
  },
  postgresql: {
    variant: "default",
    icon: "simple-icons:postgresql",
    banner: { bg: "rgba(99, 102, 241, 0.12)", color: "#6366f1", border: "rgba(99, 102, 241, 0.3)" },
  },
  clickhouse: {
    variant: "error",
    icon: "simple-icons:clickhouse",
    banner: { bg: "rgba(239, 68, 68, 0.12)", color: "#dc2626", border: "rgba(239, 68, 68, 0.3)" },
  },
};

export const QAN_ENGINE_FALLBACK: QanEngineMeta = {
  variant: "default",
  icon: "carbon:data-base",
  banner: { bg: "rgba(100, 116, 139, 0.12)", color: "#64748b", border: "rgba(100, 116, 139, 0.3)" },
};

export function qanEngineMeta(engine: string | undefined | null): QanEngineMeta {
  return QAN_ENGINE_META[engine ?? ""] ?? QAN_ENGINE_FALLBACK;
}
