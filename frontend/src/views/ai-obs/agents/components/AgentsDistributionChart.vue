<script setup lang="ts">
/**
 * AgentsDistributionChart — Agent Registry overview graph. Categorical BarChart
 * (agents by kind, stacked by status) rendered AFTER the filter, per the TFO
 * page standard (stat row → filter → graph → datatable). Reflects the current
 * filtered rows. One TfoSectionCard wrapping one TfoChartPanel (chart-type=bar).
 */
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { TfoSectionCard } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { RegisteredAgent } from "@/api/ai-obs-monitors";

const props = defineProps<{ rows: RegisteredAgent[]; loading?: boolean }>();

const { t } = useI18n();
const collapsed = ref(false);

const KIND_KEYS = ["agent", "chain", "assistant", "session"] as const;
const STATUS_META: Array<{ key: string; color: string }> = [
  { key: "active", color: "#22c55e" },
  { key: "paused", color: "#f59e0b" },
  { key: "inactive", color: "#94a3b8" },
];

const option = computed<EChartsOption>(() => {
  // Categories = agent kinds actually present (fallback to the known set).
  const present = new Set(props.rows.map((a) => a.agentKind).filter(Boolean));
  const kinds = KIND_KEYS.filter((k) => present.has(k));
  const categories = kinds.length ? kinds : [...KIND_KEYS];
  const kindLabel = (k: string) => t(`aiObsAgents.kind.${k}`);
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, confine: true },
    xAxis: {
      type: "category",
      data: categories.map((k) => kindLabel(k)),
      axisLabel: { fontSize: 11 },
    },
    yAxis: { type: "value", minInterval: 1 },
    series: STATUS_META.map((s) => ({
      name: t(`aiObsAgents.status.${s.key}`),
      type: "bar",
      stack: "agents",
      itemStyle: { color: s.color },
      data: categories.map(
        (k) => props.rows.filter((a) => a.agentKind === k && a.status === s.key).length,
      ),
    })),
  };
});
</script>

<template>
  <TfoSectionCard
    :title="t('aiObsAgents.dist.title')"
    icon="carbon:chart-bar"
    v-model:collapsed="collapsed"
  >
    <TfoChartPanel
      widget-id="LLM10044"
      signal="events"
      icon="chart-bar"
      unit="agents"
      chart-type="bar"
      :title="t('aiObsAgents.dist.title')"
      :subtitle="t('aiObsAgents.dist.subtitle')"
      :description="t('aiObsAgents.dist.subtitle')"
      :option="option"
      :loading="loading"
      show-query-bar
      :query-collapsed="true"
    />
  </TfoSectionCard>
</template>
