<script setup lang="ts">
// Status Page — Display Settings. Colorful key/value section via
// TfoKeyValueColor; boolean toggles keep a semantic Shown/Hidden
// (Enabled/Disabled) colored tag through named slots.
import { computed } from "vue";
import { NTag } from "naive-ui";
import type { StatusPage } from "@/types/statuspage";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import type { ColorKeyValueRow } from "@/platform/components/tables/TfoKeyValueColor.vue";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

const props = defineProps<{
  display: StatusPage["display"];
}>();

function shownText(on: boolean): string {
  return on ? t("monitoring.statusPage.shown") : t("monitoring.statusPage.hidden");
}

function rangeLabel(range: number): string {
  if (range === 1) return "24h";
  if (range === 7) return "7d";
  if (range === 30) return "30d";
  if (range === 90) return "90d";
  return `${range}d`;
}

/** Booleans that carry a colored Shown/Hidden tag: value + on-state per slot. */
const toggles = computed(() => {
  const d = props.display;
  return {
    showUptimePct: d.showUptimePercentage,
    showResponseTime: d.showResponseTime,
    showIncidentHistory: d.showIncidentHistory,
    maintenanceSchedule: d.showMaintenanceSchedule,
    showLegend: d.showLegend,
  } as Record<string, boolean>;
});

const rows = computed<ColorKeyValueRow[]>(() => {
  const d = props.display;
  const list: ColorKeyValueRow[] = [
    {
      key: t("monitoring.statusPage.showUptimePct"),
      value: shownText(d.showUptimePercentage),
      icon: "carbon:percentage",
      iconColor: d.showUptimePercentage ? "#22c55e" : "#9ca3af",
      slot: "showUptimePct",
    },
    {
      key: t("monitoring.statusPage.showResponseTime"),
      value: shownText(d.showResponseTime),
      icon: "carbon:time",
      iconColor: d.showResponseTime ? "#22c55e" : "#9ca3af",
      slot: "showResponseTime",
    },
    {
      key: t("monitoring.statusPage.showIncidentHistory"),
      value: shownText(d.showIncidentHistory),
      icon: "carbon:warning-alt",
      iconColor: d.showIncidentHistory ? "#22c55e" : "#9ca3af",
      slot: "showIncidentHistory",
    },
    {
      key: t("monitoring.statusPage.maintenanceSchedule"),
      value: shownText(d.showMaintenanceSchedule),
      icon: "carbon:tools",
      iconColor: d.showMaintenanceSchedule ? "#22c55e" : "#9ca3af",
      slot: "maintenanceSchedule",
    },
    {
      key: t("monitoring.statusPage.allowSubscriptions"),
      value: d.allowSubscriptions
        ? t("monitoring.statusPage.enabled")
        : t("monitoring.statusPage.disabled"),
      icon: "carbon:email",
      iconColor: d.allowSubscriptions ? "#22c55e" : "#9ca3af",
      slot: "allowSubscriptions",
    },
    {
      key: t("monitoring.statusPage.showLegend"),
      value: shownText(d.showLegend),
      icon: "carbon:list-boxes",
      iconColor: d.showLegend ? "#22c55e" : "#9ca3af",
      slot: "showLegend",
    },
    {
      key: t("monitoring.statusPage.uptimeRanges"),
      value: (d.uptimeRanges ?? []).map(rangeLabel).join(", "),
      icon: "carbon:chart-line",
      iconColor: "#3b82f6",
    },
    {
      key: t("monitoring.statusPage.historyDays"),
      value: t("monitoring.statusPage.daysValue", { n: d.historyDays }),
      icon: "carbon:calendar",
      iconColor: "#f59e0b",
    },
  ];
  if (d.theme) {
    list.push({
      key: t("monitoring.statusPage.theme"),
      value: d.theme,
      icon: "carbon:color-palette",
      iconColor: "#8b5cf6",
    });
  }
  if (d.googleAnalyticsId) {
    list.push({
      key: t("monitoring.statusPage.gaTracking"),
      value: d.googleAnalyticsId,
      icon: "carbon:analytics",
      iconColor: "#06b6d4",
      mono: true,
    });
  }
  return list;
});
</script>

<template>
  <div class="detail-section">
    <TfoKeyValueColor
      :title="t('monitoring.statusPage.displaySettings')"
      icon="carbon:settings"
      :rows="rows"
    >
      <template
        v-for="name in ['showUptimePct', 'showResponseTime', 'showIncidentHistory', 'maintenanceSchedule', 'showLegend']"
        :key="name"
        #[`value-${name}`]
      >
        <NTag
          :bordered="false"
          size="small"
          round
          :type="toggles[name] ? 'success' : 'default'"
        >
          {{ toggles[name] ? t('monitoring.statusPage.shown') : t('monitoring.statusPage.hidden') }}
        </NTag>
      </template>
      <template #value-allowSubscriptions>
        <NTag
          :bordered="false"
          size="small"
          round
          :type="display.allowSubscriptions ? 'success' : 'default'"
        >
          {{ display.allowSubscriptions ? t('monitoring.statusPage.enabled') : t('monitoring.statusPage.disabled') }}
        </NTag>
      </template>
    </TfoKeyValueColor>
  </div>
</template>
