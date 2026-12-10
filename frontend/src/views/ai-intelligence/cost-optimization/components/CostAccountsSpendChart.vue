<script setup lang="ts">
// CostAccountsSpendChart — month-to-date spend aggregated by provider (BarChart).
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel } from "@/platform";
import { SERIES_COLORS } from "@/platform/charts/chart-colors";
import type { EChartsOption } from "echarts";
import type { CloudAccount } from "@/types/ai-intelligence";

const props = defineProps<{ accounts: CloudAccount[]; loading?: boolean }>();
const { t } = useI18n();

const PROVIDER_LABEL: Record<string, string> = {
  aws: "AWS",
  gcp: "GCP",
  azure: "Azure",
  alibaba: "Alibaba Cloud",
  huawei: "Huawei Cloud",
  digitalocean: "DigitalOcean",
};

const byProvider = computed(() => {
  const map = new Map<string, number>();
  for (const a of props.accounts) {
    map.set(a.provider, (map.get(a.provider) ?? 0) + (a.mtdSpend ?? 0));
  }
  return Array.from(map.entries()).sort((x, y) => y[1] - x[1]);
});

const option = computed<EChartsOption>(() => {
  const entries = byProvider.value;
  if (!entries.length) return {};
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    xAxis: {
      type: "category",
      data: entries.map(([p]) => PROVIDER_LABEL[p] ?? p.toUpperCase()),
      axisLabel: { color: "#94a3b8" },
    },
    yAxis: {
      type: "value",
      axisLabel: { color: "#94a3b8", formatter: (v: number) => `$${v.toLocaleString("en-US")}` },
    },
    series: [
      {
        type: "bar",
        barMaxWidth: 48,
        data: entries.map(([, v], i) => ({
          value: Math.round(v),
          itemStyle: {
            color: SERIES_COLORS[i % SERIES_COLORS.length],
            borderRadius: [4, 4, 0, 0],
          },
        })),
      },
    ],
  };
});
</script>

<template>
  <TfoChartPanel
    widget-id="CST10005"
    signal="metrics"
    icon="chart-bar"
    unit="USD"
    chart-type="bar"
    :show-type-toggle="false"
    :title="t('aiIntelligence.cost.accounts.chart.title')"
    :subtitle="t('aiIntelligence.cost.accounts.chart.subtitle')"
    :description="t('aiIntelligence.cost.accounts.chart.description')"
    :option="option"
    :loading="loading"
    show-query-bar
    :query-collapsed="true"
  />
</template>
