<script setup lang="ts">
/**
 * AI Observability — Datasets list (Wave 5). Curated evaluation datasets
 * (LLM20020/LLM20021 stat row + LLM30010 datatable). Thin orchestrator over
 * useAiObsEvals; TFO components only.
 */
import { computed, h, ref } from "vue";
import { useI18n } from "vue-i18n";
import { NInput, NTag } from "naive-ui";
import type { EChartsOption } from "echarts";
import {
  TfoPageHeader,
  TfoDataTable,
  TfoFilterSection,
  TfoSelect,
  TfoSectionCard,
  TfoEmptyState,
  TfoButton,
  TfoIcon,
  timeCell,
} from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import { AiObsStatPanels } from "../components";
import { useAiObsEvals } from "../useAiObsEvals";
import { formatNumber } from "@/utils/format";
import { SERIES_COLORS } from "@/utils/chartColors";
import type { Dataset } from "@/api/ai-obs-evals";

const { t } = useI18n();
const { loading, datasets, statCards, reload } = useAiObsEvals();

// ── Filters (search + source) ─────────────────────────────────────────────────
const search = ref("");
const source = ref<string[]>([]);

// Apply re-loads the datasets with the current filter (list is filtered
// client-side). Refresh resets the filter to defaults and reloads.
function applyFilters() {
  void reload();
}
function resetFilters() {
  search.value = "";
  source.value = [];
  void reload();
}

const sourceOptions = computed(() => {
  const set = new Set<string>();
  for (const d of datasets.value) if (d.source) set.add(d.source);
  return [...set].sort().map((s) => ({ label: s, value: s }));
});

const filteredDatasets = computed(() => {
  const q = search.value.trim().toLowerCase();
  return datasets.value.filter((d) => {
    if (source.value.length && !source.value.includes(d.source)) return false;
    if (q) {
      const hay = `${d.name} ${d.slug} ${d.source}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
});

// ── Examples-per-dataset chart (LLM10003) ────────────────────────────────────
const hasChartData = computed(() => filteredDatasets.value.length > 0);

const chartOption = computed<EChartsOption>(() => {
  const rows = [...filteredDatasets.value].sort(
    (a, b) => b.exampleCount - a.exampleCount,
  );
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
    xAxis: {
      type: "category",
      data: rows.map((d) => d.name),
      axisLabel: { interval: 0, rotate: rows.length > 6 ? 30 : 0 },
    },
    yAxis: { type: "value", minInterval: 1 },
    series: [
      {
        name: t("aiObsEvals.datasets.examples"),
        type: "bar",
        itemStyle: { color: SERIES_COLORS[0] },
        data: rows.map((d) => d.exampleCount),
      },
    ],
  };
});

const columns = computed(() => [
  {
    title: t("aiObsEvals.datasets.name"),
    subtitle: t("aiObsEvals.datasets.nameSub"),
    key: "name",
    width: 260,
    ellipsis: { tooltip: true },
    sorter: (a: Dataset, b: Dataset) => a.name.localeCompare(b.name),
    render: (row: Dataset) => h("span", { class: "strong" }, row.name),
  },
  {
    title: t("aiObsEvals.datasets.slug"),
    subtitle: t("aiObsEvals.datasets.slugSub"),
    key: "slug",
    width: 200,
    ellipsis: { tooltip: true },
    render: (row: Dataset) => h("span", { class: "mono" }, row.slug),
  },
  {
    title: t("aiObsEvals.datasets.source"),
    subtitle: t("aiObsEvals.datasets.sourceSub"),
    key: "source",
    width: 160,
    align: "center" as const,
    render: (row: Dataset) =>
      h(NTag, { size: "small", type: "info", bordered: false }, () => row.source),
  },
  {
    title: t("aiObsEvals.datasets.examples"),
    subtitle: t("aiObsEvals.datasets.examplesSub"),
    key: "exampleCount",
    width: 130,
    align: "center" as const,
    sorter: (a: Dataset, b: Dataset) => a.exampleCount - b.exampleCount,
    render: (row: Dataset) => h("span", { class: "mono" }, formatNumber(row.exampleCount)),
  },
  {
    title: t("aiObsEvals.datasets.version"),
    subtitle: t("aiObsEvals.datasets.versionSub"),
    key: "version",
    width: 110,
    align: "center" as const,
    render: (row: Dataset) => h("span", { class: "mono" }, `v${row.version}`),
  },
  {
    title: t("aiObsEvals.datasets.updated"),
    subtitle: t("aiObsEvals.datasets.updatedSub"),
    key: "updatedAt",
    width: 190,
    render: (row: Dataset) => timeCell(row.updatedAt),
  },
]);

const scrollX = 260 + 200 + 160 + 130 + 110 + 190;
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('aiObsEvals.datasets.title')"
      :subtitle="t('aiObsEvals.datasets.subtitle')"
      icon="carbon:data-table"
    />

    <AiObsStatPanels :stat-cards="statCards" />

    <TfoFilterSection :title="t('aiObsEvals.datasets.filterTitle')" icon="filter">
      <template #actions>
        <TfoButton variant="primary" size="sm" @click="applyFilters">
          <template #icon-left><TfoIcon icon="carbon:checkmark" /></template>
          {{ t('common.apply') }}
        </TfoButton>
        <TfoButton variant="ghost" size="sm" @click="resetFilters">
          <template #icon-left><TfoIcon icon="carbon:restart" /></template>
          {{ t('common.refresh') }}
        </TfoButton>
      </template>
      <div class="filter-row">
        <NInput
          :value="search"
          :placeholder="t('aiObsEvals.datasets.searchPlaceholder')"
          clearable
          @update:value="(v: string) => (search = v || '')"
        />
        <TfoSelect
          :value="source"
          :options="sourceOptions"
          multiple
          clearable
          :placeholder="t('aiObsEvals.datasets.allSources')"
          @update:value="(v: string[]) => (source = v)"
        />
      </div>
    </TfoFilterSection>

    <TfoSectionCard
      :title="t('aiObsEvals.datasets.chartSectionTitle')"
      icon="carbon:chart-bar"
    >
      <TfoChartPanel
        widget-id="LLM10003"
        signal="traces"
        icon="carbon:chart-bar"
        unit="count"
        :title="t('aiObsEvals.datasets.chartTitle')"
        :subtitle="t('aiObsEvals.datasets.chartSubtitle')"
        :description="t('aiObsEvals.datasets.chartDescription')"
        :option="chartOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
      />
    </TfoSectionCard>

    <TfoDataTable
      :title="t('aiObsEvals.datasets.tableTitle')"
      :subtitle="t('aiObsEvals.datasets.tableSubtitle')"
      icon="carbon:data-table"
      show-count
      :count-label="t('aiObsEvals.datasets.countLabel')"
      :columns="columns"
      :data="filteredDatasets"
      :loading="loading"
      :row-key="(row: Dataset) => row.id"
      :scroll-x="scrollX"
      searchable
      :search-placeholder="t('aiObsEvals.datasets.searchPlaceholder')"
      exportable
      export-filename="ai-obs-datasets"
    />
  </div>
</template>
