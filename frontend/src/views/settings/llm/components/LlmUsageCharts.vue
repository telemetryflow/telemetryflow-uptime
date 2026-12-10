<script setup lang="ts">
/**
 * LlmUsageCharts — BYOLLM model usage / utilisation + token capacity charts for
 * the AI Agent (BYOLLM) page. Four charts (bar + line) grouped in exactly ONE
 * TfoSectionCard, all client-derived from the REAL provider catalog (no
 * fabrication):
 *   1. LLM10004 — Models per Provider (bar)
 *   2. LLM10005 — Model Status by Provider (enabled vs disabled, stacked bar)
 *   3. LLM10006 — Max Token Capacity by Model (top N, bar)
 *   4. LLM10007 — Token Capacity Distribution (bar)
 */
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { TfoSectionCard, TfoEmptyState } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { LLMProvider } from "@/api/llm-config";
import { SERIES_COLORS } from "@/utils/chartColors";

const { t } = useI18n();

const props = defineProps<{
  providers: LLMProvider[];
  loading?: boolean;
}>();

const DEFAULT_MAX_TOKENS = 4096;
const TOP_MODELS = 12;

const hasData = computed(() => props.providers.length > 0);

// ── 1. Models per Provider (bar) ──────────────────────────────────────────────
const modelsPerProviderOption = computed<EChartsOption>(() => {
  const counts = new Map<string, number>();
  for (const p of props.providers) {
    counts.set(p.provider, (counts.get(p.provider) ?? 0) + 1);
  }
  const rows = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    xAxis: {
      type: "category",
      data: rows.map((r) => r[0]),
      axisLabel: { interval: 0, rotate: rows.length > 6 ? 30 : 0 },
    },
    yAxis: { type: "value", minInterval: 1 },
    series: [
      {
        name: t("settings.llm.charts.modelsPerProvider.series"),
        type: "bar",
        itemStyle: { color: SERIES_COLORS[0] },
        data: rows.map((r) => r[1]),
      },
    ],
  };
});

// ── 2. Model Status by Provider (enabled vs disabled, stacked bar) ────────────
const statusByProviderOption = computed<EChartsOption>(() => {
  const enabled = new Map<string, number>();
  const disabled = new Map<string, number>();
  for (const p of props.providers) {
    const target = p.enabled ? enabled : disabled;
    target.set(p.provider, (target.get(p.provider) ?? 0) + 1);
  }
  const vendors = [
    ...new Set(props.providers.map((p) => p.provider)),
  ].sort();
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    xAxis: {
      type: "category",
      data: vendors,
      axisLabel: { interval: 0, rotate: vendors.length > 6 ? 30 : 0 },
    },
    yAxis: { type: "value", minInterval: 1 },
    series: [
      {
        name: t("settings.llm.charts.statusByProvider.enabled"),
        type: "bar",
        stack: "status",
        itemStyle: { color: SERIES_COLORS[2] },
        data: vendors.map((v) => enabled.get(v) ?? 0),
      },
      {
        name: t("settings.llm.charts.statusByProvider.disabled"),
        type: "bar",
        stack: "status",
        itemStyle: { color: SERIES_COLORS[5] },
        data: vendors.map((v) => disabled.get(v) ?? 0),
      },
    ],
  };
});

// ── 3. Max Token Capacity by Model (top N, bar) ───────────────────────────────
const maxTokensOption = computed<EChartsOption>(() => {
  const rows = [...props.providers]
    .map((p) => ({
      name: p.displayName || p.modelId,
      tokens: p.maxTokens || DEFAULT_MAX_TOKENS,
    }))
    .sort((a, b) => b.tokens - a.tokens)
    .slice(0, TOP_MODELS);
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    xAxis: {
      type: "category",
      data: rows.map((r) => r.name),
      axisLabel: { interval: 0, rotate: 30 },
    },
    yAxis: { type: "value" },
    series: [
      {
        name: t("settings.llm.charts.maxTokensByModel.series"),
        type: "bar",
        itemStyle: { color: SERIES_COLORS[1] },
        data: rows.map((r) => r.tokens),
      },
    ],
  };
});

// ── 4. Token Capacity Distribution (line) ─────────────────────────────────────
const tokenDistributionOption = computed<EChartsOption>(() => {
  const rows = [...props.providers]
    .map((p) => ({
      name: p.displayName || p.modelId,
      tokens: p.maxTokens || DEFAULT_MAX_TOKENS,
    }))
    .sort((a, b) => a.tokens - b.tokens);
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    xAxis: {
      type: "category",
      data: rows.map((r) => r.name),
      axisLabel: { show: false },
    },
    yAxis: { type: "value" },
    series: [
      {
        name: t("settings.llm.charts.tokenDistribution.series"),
        type: "bar",
        itemStyle: { color: SERIES_COLORS[3] },
        data: rows.map((r) => r.tokens),
      },
    ],
  };
});
</script>

<template>
  <TfoSectionCard
    :title="t('settings.llm.charts.sectionTitle')"
    icon="carbon:chart-multitype"
  >
    <template #actions>
      <span v-if="hasData" class="tfo-badge is-info">{{
        t("settings.llm.charts.count", { n: props.providers.length })
      }}</span>
    </template>

    <TfoEmptyState
      v-if="!hasData"
      icon="carbon:chart-multitype"
      :title="t('settings.llm.charts.emptyTitle')"
      :body="t('settings.llm.charts.emptyBody')"
    />
    <div v-else class="grid grid--2">
      <TfoChartPanel
        widget-id="LLM10004"
        chart-type="bar"
        signal="metrics"
        icon="carbon:chart-bar"
        unit="count"
        :title="t('settings.llm.charts.modelsPerProvider.title')"
        :subtitle="t('settings.llm.charts.modelsPerProvider.subtitle')"
        :description="t('settings.llm.charts.modelsPerProvider.description')"
        :option="modelsPerProviderOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="LLM10005"
        chart-type="bar"
        signal="metrics"
        icon="carbon:categories"
        unit="count"
        :title="t('settings.llm.charts.statusByProvider.title')"
        :subtitle="t('settings.llm.charts.statusByProvider.subtitle')"
        :description="t('settings.llm.charts.statusByProvider.description')"
        :option="statusByProviderOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="LLM10006"
        chart-type="bar"
        signal="metrics"
        icon="carbon:data-volume"
        unit="tokens"
        :title="t('settings.llm.charts.maxTokensByModel.title')"
        :subtitle="t('settings.llm.charts.maxTokensByModel.subtitle')"
        :description="t('settings.llm.charts.maxTokensByModel.description')"
        :option="maxTokensOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="LLM10007"
        chart-type="bar"
        signal="metrics"
        icon="carbon:chart-bar"
        unit="tokens"
        :title="t('settings.llm.charts.tokenDistribution.title')"
        :subtitle="t('settings.llm.charts.tokenDistribution.subtitle')"
        :description="t('settings.llm.charts.tokenDistribution.description')"
        :option="tokenDistributionOption"
        :loading="props.loading"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>
