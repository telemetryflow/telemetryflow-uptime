/**
 * useStatusPageOverview — Commercial-grade overview derivations for the
 * Status Pages list. Pure computeds over the already-fetched status pages.
 *
 *  - TfoSeverityBanner : surfaced when any page has active incidents
 *  - TfoHealthDonut    : operational / degraded / outage / maintenance mix
 *  - TfoTopListCard    : pages ranked by active-incident count
 *
 * No fetching — data flows in from the page's statusPages ref.
 */

import { computed, type Ref, type ComputedRef } from "vue";
import { useI18n } from "vue-i18n";
import type { StatusPage } from "@/types/statuspage";
import type { HealthSegment } from "@/platform/components/charts/TfoHealthDonut.vue";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";

export interface StatusPageBannerState {
  severity: "critical" | "warning" | "info" | "success";
  title: string;
  description: string;
  count: number;
}

export interface UseStatusPageOverviewOptions {
  statusPages: Ref<StatusPage[]>;
}

export interface UseStatusPageOverviewReturn {
  healthSegments: ComputedRef<HealthSegment[]>;
  incidentLeaders: ComputedRef<TopListItem[]>;
  banner: ComputedRef<StatusPageBannerState>;
  hasIncidents: ComputedRef<boolean>;
}

function isOutage(status: string): boolean {
  return status === "partial_outage" || status === "major_outage";
}

export function useStatusPageOverview(
  options: UseStatusPageOverviewOptions,
): UseStatusPageOverviewReturn {
  const { statusPages } = options;
  const { t } = useI18n();

  const healthSegments = computed<HealthSegment[]>(() => {
    const pages = statusPages.value;
    const operational = pages.filter((p) => p.overallStatus === "operational").length;
    const degraded = pages.filter((p) => p.overallStatus === "degraded_performance").length;
    const outage = pages.filter((p) => isOutage(p.overallStatus)).length;
    const maintenance = pages.filter((p) => p.overallStatus === "maintenance").length;
    return [
      { label: t("monitoring.statusPage.operational"), value: operational, color: "#22c55e" },
      { label: t("monitoring.statusPage.degraded"), value: degraded, color: "#f59e0b" },
      { label: t("monitoring.statusPage.outage"), value: outage, color: "#ef4444" },
      { label: t("monitoring.statusPage.maintenance"), value: maintenance, color: "#3b82f6" },
    ].filter((seg) => seg.value > 0);
  });

  const incidentLeaders = computed<TopListItem[]>(() => {
    const withIncidents = statusPages.value
      .map((p) => ({ page: p, count: p.activeIncidents || 0 }))
      .filter((x) => x.count > 0)
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    const max = withIncidents.length > 0 ? withIncidents[0].count : 1;

    return withIncidents.map(({ page, count }) => ({
      label: page.title,
      sublabel: `/status/${page.slug}`,
      value: count,
      displayValue: t("monitoring.statusPage.countActive", { n: count }),
      percent: max > 0 ? (count / max) * 100 : 0,
      color: "#ef4444",
    }));
  });

  const totalActiveIncidents = computed(() =>
    statusPages.value.reduce((sum, p) => sum + (p.activeIncidents || 0), 0),
  );

  const hasIncidents = computed(() => totalActiveIncidents.value > 0);

  const banner = computed<StatusPageBannerState>(() => {
    const count = totalActiveIncidents.value;
    const outages = statusPages.value.filter((p) => isOutage(p.overallStatus)).length;
    if (outages > 0) {
      return {
        severity: "critical",
        title: t("monitoring.statusPage.bannerOutageTitle", { n: outages }, outages),
        description: t("monitoring.statusPage.bannerOutageDesc", { n: count }, count),
        count,
      };
    }
    if (count > 0) {
      return {
        severity: "warning",
        title: t("monitoring.statusPage.bannerIncidentsTitle", { n: count }, count),
        description: t("monitoring.statusPage.bannerIncidentsDesc"),
        count,
      };
    }
    const pageCount = statusPages.value.length;
    return {
      severity: "success",
      title: t("monitoring.statusPage.noActiveIncidents"),
      description: t("monitoring.statusPage.bannerAllClearDesc", { n: pageCount }, pageCount),
      count: 0,
    };
  });

  return { healthSegments, incidentLeaders, banner, hasIncidents };
}
