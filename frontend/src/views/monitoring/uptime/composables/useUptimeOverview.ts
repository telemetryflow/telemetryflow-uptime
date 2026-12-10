/**
 * useUptimeOverview — Commercial-grade overview derivations for the Uptime page.
 *
 * Pure, side-effect-free computeds derived from the already-fetched monitors +
 * stats. Powers the Datadog-class overview strip:
 *  - TfoSeverityBanner    : surfaced when any monitor is down/degraded
 *  - TfoHealthDonut       : up / degraded / down / paused distribution
 *  - TfoTopListCard       : slowest monitors by response time
 *
 * No fetching happens here — data flows in from useUptimeMonitors / useUptimeStats
 * so the "no mock fallback" contract is honored upstream.
 */

import { computed, type ComputedRef, type Ref } from "vue";
import { useI18n } from "vue-i18n";
import type { Monitor } from "@/types/uptime";
import type { HealthSegment } from "@/platform/components/charts/TfoHealthDonut.vue";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";

export interface UptimeOverviewSummary {
  up: number;
  down: number;
  degraded: number;
  paused: number;
  avgUptime: number;
  avgResponseTime: number;
  total: number;
}

export interface UptimeBannerState {
  severity: "critical" | "warning" | "success";
  title: string;
  description: string;
  count: number;
}

export interface UseUptimeOverviewOptions {
  monitors: Ref<Monitor[]>;
  stats: ComputedRef<UptimeOverviewSummary>;
}

export interface UseUptimeOverviewReturn {
  healthSegments: ComputedRef<HealthSegment[]>;
  slowestMonitors: ComputedRef<TopListItem[]>;
  banner: ComputedRef<UptimeBannerState>;
  hasIssues: ComputedRef<boolean>;
}

/** Response time in ms for a monitor, resilient to missing stats. */
export function monitorResponseTime(m: Monitor): number {
  return m.uptimeStats?.avgResponseTime24h || m.lastResponseTime || 0;
}

export function useUptimeOverview(
  options: UseUptimeOverviewOptions,
): UseUptimeOverviewReturn {
  const { monitors, stats } = options;
  const { t } = useI18n();

  const healthSegments = computed<HealthSegment[]>(() => {
    const s = stats.value;
    return [
      { label: t("monitoring.uptime.health.up"), value: s.up, color: "#22c55e" },
      { label: t("monitoring.uptime.health.degraded"), value: s.degraded, color: "#f59e0b" },
      { label: t("monitoring.uptime.health.down"), value: s.down, color: "#ef4444" },
      { label: t("monitoring.uptime.health.paused"), value: s.paused, color: "#9ca3af" },
    ].filter((seg) => seg.value > 0);
  });

  const slowestMonitors = computed<TopListItem[]>(() => {
    const withTime = monitors.value
      .map((m) => ({ monitor: m, ms: monitorResponseTime(m) }))
      .filter((x) => x.ms > 0)
      .sort((a, b) => b.ms - a.ms)
      .slice(0, 10);

    const max = withTime.length > 0 ? withTime[0].ms : 1;

    return withTime.map(({ monitor, ms }) => ({
      label: monitor.name,
      sublabel: monitor.url,
      value: ms,
      displayValue: `${Math.round(ms)}ms`,
      percent: max > 0 ? (ms / max) * 100 : 0,
      color: ms > 1000 ? "#ef4444" : ms > 500 ? "#f59e0b" : "#22c55e",
    }));
  });

  const hasIssues = computed(() => stats.value.down > 0 || stats.value.degraded > 0);

  const banner = computed<UptimeBannerState>(() => {
    const s = stats.value;
    if (s.down > 0) {
      return {
        severity: "critical",
        title: t("monitoring.uptime.banner.downTitle", { n: s.down }, s.down),
        description:
          s.degraded > 0
            ? t("monitoring.uptime.banner.downWithDegraded", { n: s.degraded }, s.degraded)
            : t("monitoring.uptime.banner.downDescription"),
        count: s.down,
      };
    }
    if (s.degraded > 0) {
      return {
        severity: "warning",
        title: t("monitoring.uptime.banner.degradedTitle", { n: s.degraded }, s.degraded),
        description: t("monitoring.uptime.banner.degradedDescription"),
        count: s.degraded,
      };
    }
    return {
      severity: "success",
      title: t("monitoring.uptime.banner.operationalTitle"),
      description: t("monitoring.uptime.banner.operationalDescription", { n: s.up }, s.up),
      count: s.up,
    };
  });

  return { healthSegments, slowestMonitors, banner, hasIssues };
}
