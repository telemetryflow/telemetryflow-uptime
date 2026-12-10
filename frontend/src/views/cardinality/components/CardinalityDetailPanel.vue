<script setup lang="ts">
/**
 * CardinalityDetailPanel — right-side drawer for one column's cardinality detail.
 * Header title+subtitle, small stat strip (4 cards), colored key/value info,
 * advisory recommendation, and a raw-JSON section. Open state owned by the
 * layout store (via TfoDetailPanel).
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoDetailPanel,
  TfoStatCard,
  TfoKeyValueColor,
  TfoRawJsonSection,
} from "@/platform";
import { formatNumber } from "@/utils/format";
import type { CardinalityColumnDetail } from "@/api/cardinality";

const { t } = useI18n();

const props = defineProps<{
  detail: CardinalityColumnDetail | null;
  loading?: boolean;
}>();

const title = computed(() =>
  props.detail
    ? `${props.detail.tableName}.${props.detail.columnName}`
    : t("cardinality.detail.title"),
);

type StatAccent = "primary" | "warning" | "info" | "success";
const statCards = computed<
  Array<{ label: string; value: string; accent: StatAccent; icon: string }>
>(() => {
  const l = props.detail?.latest;
  if (!l) return [];
  return [
    { label: t("cardinality.table.cardinality"), value: formatNumber(l.uniqEstimate), accent: "primary", icon: "chart-histogram" },
    { label: t("cardinality.table.growth"), value: `${l.growthPct7d.toFixed(1)}%`, accent: "warning", icon: "chart-line" },
    { label: t("cardinality.table.filterUsage"), value: formatNumber(l.filterQueryCount), accent: "info", icon: "search" },
    { label: t("cardinality.table.tier"), value: l.tier, accent: "success", icon: "layers" },
  ];
});

const infoRows = computed(() => {
  const d = props.detail;
  if (!d) return [];
  return [
    { key: t("cardinality.table.tableName"), value: d.tableName, icon: "carbon:data-table", iconColor: "#3b82f6", mono: true },
    { key: t("cardinality.table.capability"), value: d.collectorCapability, icon: "carbon:categories", iconColor: "#8b5cf6" },
    { key: t("cardinality.detail.signal"), value: d.signalType, icon: "carbon:flow", iconColor: "#06b6d4" },
    { key: t("cardinality.detail.module"), value: d.module, icon: "carbon:cube", iconColor: "#10b981" },
    { key: t("cardinality.detail.status"), value: d.status, icon: "carbon:information", iconColor: "#f59e0b" },
    {
      key: t("cardinality.detail.nonNull"),
      value: d.latest ? `${(d.latest.nonNullRatio * 100).toFixed(0)}%` : "—",
      icon: "carbon:percentage",
      iconColor: "#3b82f6",
    },
  ];
});

const recRows = computed(() => {
  const r = props.detail?.recommendation;
  if (!r) return [];
  return [
    { key: t("cardinality.rec.current"), value: r.currentTier, icon: "carbon:layers", iconColor: "#64748b" },
    { key: t("cardinality.rec.recommended"), value: r.recommendedTier, icon: "carbon:idea", iconColor: "#10b981" },
    { key: t("cardinality.rec.priority"), value: t(`cardinality.priority.${r.priority}`), icon: "carbon:warning", iconColor: "#ef4444" },
    { key: t("cardinality.rec.reason"), value: r.reason, icon: "carbon:document", iconColor: "#3b82f6" },
  ];
});
</script>

<template>
  <TfoDetailPanel
    :title="title"
    :subtitle="t('cardinality.detail.subtitle')"
    icon="carbon:column"
  >
    <template
      v-if="detail"
      #stats
    >
      <TfoStatCard
        v-for="c in statCards"
        :key="c.label"
        size="small"
        :label="c.label"
        :value="c.value"
        :accent="c.accent"
        :icon="c.icon"
      />
    </template>

    <div
      v-if="detail"
      class="detail-body"
    >
      <TfoKeyValueColor
        :title="t('cardinality.detail.infoTitle')"
        icon="carbon:information"
        :rows="infoRows"
      />
      <TfoKeyValueColor
        v-if="recRows.length"
        :title="t('cardinality.detail.recTitle')"
        icon="carbon:idea"
        :rows="recRows"
      />
      <TfoRawJsonSection
        :data="(detail as unknown as Record<string, unknown>)"
        :label="t('cardinality.detail.rawJson')"
        :title="t('cardinality.detail.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </div>
  </TfoDetailPanel>
</template>
