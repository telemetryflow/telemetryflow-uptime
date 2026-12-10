// Shared helpers for the ServiceDetailPanel shell and its async-loaded
// sections (info / performance / insights / dependencies).
import type { ServiceStatus } from "@/api/service-map";

export interface ServiceStatusStyle {
  color: string;
  bg: string;
  borderColor: string;
  icon: string;
}

export const SERVICE_STATUS_CONFIG: Record<string, ServiceStatusStyle> = {
  healthy: {
    color: "#22c55e",
    bg: "rgba(34, 197, 94, 0.1)",
    borderColor: "rgba(34, 197, 94, 0.2)",
    icon: "carbon:checkmark-filled",
  },
  degraded: {
    color: "#f59e0b",
    bg: "rgba(245, 158, 11, 0.1)",
    borderColor: "rgba(245, 158, 11, 0.2)",
    icon: "carbon:warning-filled",
  },
  unhealthy: {
    color: "#ef4444",
    bg: "rgba(239, 68, 68, 0.1)",
    borderColor: "rgba(239, 68, 68, 0.2)",
    icon: "carbon:error-filled",
  },
  unknown: {
    color: "#9ca3af",
    bg: "rgba(156, 163, 175, 0.1)",
    borderColor: "rgba(156, 163, 175, 0.2)",
    icon: "carbon:help",
  },
};

export function serviceStatusStyle(
  status: ServiceStatus | undefined,
): ServiceStatusStyle {
  if (!status) return SERVICE_STATUS_CONFIG.unknown;
  return SERVICE_STATUS_CONFIG[status] || SERVICE_STATUS_CONFIG.unknown;
}

export function statusTagType(
  status: ServiceStatus,
): "success" | "warning" | "error" | "default" {
  const map: Record<ServiceStatus, "success" | "warning" | "error" | "default"> = {
    healthy: "success",
    degraded: "warning",
    unhealthy: "error",
    unknown: "default",
  };
  return map[status] || "default";
}

export function formatNumber(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return `${n}`;
}

export function getHealthColor(isHealthy: boolean): string {
  return isHealthy ? "#22c55e" : "#ef4444";
}

export function getUtilColor(pct: number): string {
  if (pct > 80) return "#ef4444";
  if (pct > 60) return "#f59e0b";
  return "#10b981";
}

export function getMethodTagType(
  method: string,
): "success" | "info" | "warning" | "error" | "default" {
  const methodUpper = method.toUpperCase();
  switch (methodUpper) {
    case "GET":
      return "info"; // Blue
    case "POST":
      return "success"; // Green
    case "PUT":
    case "PATCH":
      return "warning"; // Orange/Yellow
    case "DELETE":
      return "error"; // Red
    default:
      return "default"; // Gray
  }
}
