<script setup lang="ts">
/**
 * AI Observability — Evaluations & eval dashboard (Wave 5).
 *
 * LLM-as-a-Judge evaluations: stat row (LLM20022–LLM20027), an evaluation
 * selector, the score-distribution chart (exactly ONE TfoSectionCard →
 * TfoChartPanel, widget LLM10010), the run-results datatable (LLM30011), the
 * evaluations catalog (LLM30012) and the annotation queue (LLM30013).
 * Thin orchestrator over useAiObsEvals; TFO components only.
 */
import { computed, h, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import type { EChartsOption } from "echarts";
import {
  TfoPageHeader,
  TfoSectionCard,
  TfoDataTable,
  TfoFilterSection,
  TfoSelect,
  TfoEmptyState,
  TfoButton,
  TfoIcon,
  timeCell,
} from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import type { ChartDisplayType } from "@/platform/components/charts/TfoChartTypeToggle.vue";
import { AiObsStatPanels } from "../components";
import { useAiObsEvals } from "../useAiObsEvals";
import { formatNumber } from "@/utils/format";
import type { Evaluation, EvalResult, Annotation } from "@/api/ai-obs-evals";

const { t } = useI18n();
const {
  loading,
  evaluations,
  results,
  annotations,
  distribution,
  selectedEvaluationId,
  selectedEvaluation,
  statCards,
  reload,
} = useAiObsEvals();

const distChartType = ref<ChartDisplayType>("bar");

// ── Filters ─────────────────────────────────────────────────────────────────
// Evaluations carry no standalone "model" column; for llm_judge evals the judge
// model IS `evaluatorName`, so the Model filter maps to evaluatorName. Plus
// Evaluator Type + Status — all grounded in real eval fields.
const modelFilter = ref<string[]>([]);
const typeFilter = ref<string[]>([]);
const statusFilter = ref<string[]>([]);

const uniqSorted = (vals: (string | null | undefined)[]): string[] =>
  [...new Set(vals.filter((v): v is string => !!v))].sort();

const modelOptions = computed(() =>
  uniqSorted(evaluations.value.map((e) => e.evaluatorName)).map((m) => ({
    label: m,
    value: m,
  })),
);
const typeOptions = computed(() =>
  uniqSorted(evaluations.value.map((e) => e.evaluatorType)).map((tp) => ({
    label: tp,
    value: tp,
  })),
);
const statusOptions = computed(() =>
  uniqSorted(evaluations.value.map((e) => e.status)).map((s) => ({
    label: s,
    value: s,
  })),
);

const filteredEvaluations = computed(() =>
  evaluations.value.filter(
    (e) =>
      (!modelFilter.value.length || modelFilter.value.includes(e.evaluatorName)) &&
      (!typeFilter.value.length || typeFilter.value.includes(e.evaluatorType)) &&
      (!statusFilter.value.length || statusFilter.value.includes(e.status)),
  ),
);

const evaluationOptions = computed(() =>
  filteredEvaluations.value.map((e) => ({ label: e.name, value: e.id })),
);

// Keep the selection valid as the filters narrow the evaluation list.
watch(filteredEvaluations, (list) => {
  if (!list.some((e) => e.id === selectedEvaluationId.value)) {
    selectedEvaluationId.value = list[0]?.id ?? "";
  }
});

// Apply re-loads the eval catalog for the current selection (the selector drives
// the dashboard reactively). Refresh clears the filters + selection and reloads.
function applyFilters() {
  void reload();
}
function resetFilters() {
  modelFilter.value = [];
  typeFilter.value = [];
  statusFilter.value = [];
  selectedEvaluationId.value = "";
  void reload();
}

const hasDistribution = computed(() => distribution.value.distribution.length > 0);

// Score distribution → grouped 0.0–1.0 bar chart (10 buckets).
const distOption = computed<EChartsOption>(() => {
  const byBucket = new Map(
    distribution.value.distribution.map((d) => [Number(d.bucket), d.count]),
  );
  const categories: string[] = [];
  const data: number[] = [];
  for (let b = 0; b < 10; b += 1) {
    const lo = (b / 10).toFixed(1);
    const hi = ((b + 1) / 10).toFixed(1);
    categories.push(`${lo}–${hi}`);
    data.push(byBucket.get(b) ?? 0);
  }
  return {
    tooltip: { trigger: "axis" },
    grid: { left: 48, right: 24, top: 24, bottom: 40 },
    xAxis: {
      type: "category",
      data: categories,
      name: t("aiObsEvals.dashboard.scoreAxis"),
      nameLocation: "middle",
      nameGap: 28,
    },
    yAxis: { type: "value", name: t("aiObsEvals.dashboard.countAxis") },
    series: [
      {
        name: t("aiObsEvals.dashboard.examples"),
        type: distChartType.value === "line" ? "line" : "bar",
        data,
        smooth: true,
        areaStyle: distChartType.value === "area" ? {} : undefined,
        itemStyle: { color: "#6366f1" },
      },
    ],
  };
});

// ── Results datatable ──────────────────────────────────────────────────────────
const resultColumns = computed(() => [
  {
    title: t("aiObsEvals.results.run"),
    subtitle: t("aiObsEvals.results.runSub"),
    key: "runLabel",
    width: 150,
    render: (row: EvalResult) => h("span", { class: "mono" }, row.runLabel ?? "—"),
  },
  {
    title: t("aiObsEvals.results.total"),
    subtitle: t("aiObsEvals.results.totalSub"),
    key: "totalExamples",
    width: 120,
    align: "center" as const,
    render: (row: EvalResult) => h("span", { class: "mono" }, formatNumber(row.totalExamples)),
  },
  {
    title: t("aiObsEvals.results.passRate"),
    subtitle: t("aiObsEvals.results.passRateSub"),
    key: "passRate",
    width: 130,
    align: "center" as const,
    sorter: (a: EvalResult, b: EvalResult) => a.passRate - b.passRate,
    render: (row: EvalResult) =>
      h(
        NTag,
        {
          size: "small",
          bordered: false,
          type: row.passRate >= 0.8 ? "success" : row.passRate >= 0.6 ? "warning" : "error",
        },
        () => `${(row.passRate * 100).toFixed(1)}%`,
      ),
  },
  {
    title: t("aiObsEvals.results.meanScore"),
    subtitle: t("aiObsEvals.results.meanScoreSub"),
    key: "meanScore",
    width: 130,
    align: "center" as const,
    render: (row: EvalResult) =>
      h("span", { class: "mono" }, row.meanScore != null ? row.meanScore.toFixed(3) : "—"),
  },
  {
    title: t("aiObsEvals.results.time"),
    subtitle: t("aiObsEvals.results.timeSub"),
    key: "createdAt",
    width: 190,
    render: (row: EvalResult) => timeCell(row.createdAt),
  },
]);
const resultScrollX = 150 + 120 + 130 + 130 + 190;

// ── Evaluations catalog datatable ──────────────────────────────────────────────
const evalColumns = computed(() => [
  {
    title: t("aiObsEvals.evaluations.name"),
    subtitle: t("aiObsEvals.evaluations.nameSub"),
    key: "name",
    width: 280,
    ellipsis: { tooltip: true },
    render: (row: Evaluation) => h("span", { class: "strong" }, row.name),
  },
  {
    title: t("aiObsEvals.evaluations.evaluator"),
    subtitle: t("aiObsEvals.evaluations.evaluatorSub"),
    key: "evaluatorName",
    width: 200,
    ellipsis: { tooltip: true },
    render: (row: Evaluation) => h("span", { class: "mono" }, row.evaluatorName),
  },
  {
    title: t("aiObsEvals.evaluations.type"),
    subtitle: t("aiObsEvals.evaluations.typeSub"),
    key: "evaluatorType",
    width: 150,
    align: "center" as const,
    render: (row: Evaluation) =>
      h(
        NTag,
        {
          size: "small",
          bordered: false,
          type: row.evaluatorType === "llm_judge" ? "warning" : "info",
        },
        () =>
          row.evaluatorType === "llm_judge"
            ? t("aiObsEvals.evaluations.judge")
            : row.evaluatorType,
      ),
  },
  {
    title: t("aiObsEvals.evaluations.status"),
    subtitle: t("aiObsEvals.evaluations.statusSub"),
    key: "status",
    width: 120,
    align: "center" as const,
    render: (row: Evaluation) =>
      h(NTag, { size: "small", type: "success", bordered: false }, () => row.status),
  },
]);
const evalScrollX = 280 + 200 + 150 + 120;

// ── Annotation queue datatable ─────────────────────────────────────────────────
const annoColumns = computed(() => [
  {
    title: t("aiObsEvals.annotations.target"),
    subtitle: t("aiObsEvals.annotations.targetSub"),
    key: "targetType",
    width: 130,
    align: "center" as const,
    render: (row: Annotation) =>
      h(NTag, { size: "small", type: "info", bordered: false }, () => row.targetType),
  },
  {
    title: t("aiObsEvals.annotations.label"),
    subtitle: t("aiObsEvals.annotations.labelSub"),
    key: "label",
    width: 180,
    ellipsis: { tooltip: true },
    render: (row: Annotation) => h("span", { class: "mono" }, row.label ?? "—"),
  },
  {
    title: t("aiObsEvals.annotations.score"),
    subtitle: t("aiObsEvals.annotations.scoreSub"),
    key: "score",
    width: 110,
    align: "center" as const,
    render: (row: Annotation) =>
      h("span", { class: "mono" }, row.score != null ? row.score.toFixed(2) : "—"),
  },
  {
    title: t("aiObsEvals.annotations.passed"),
    subtitle: t("aiObsEvals.annotations.passedSub"),
    key: "passed",
    width: 110,
    align: "center" as const,
    render: (row: Annotation) =>
      row.passed == null
        ? h("span", { class: "mono" }, "—")
        : h(
            NTag,
            {
              size: "small",
              bordered: false,
              type: row.passed ? "success" : "error",
            },
            () => (row.passed ? t("aiObsEvals.annotations.yes") : t("aiObsEvals.annotations.no")),
          ),
  },
  {
    title: t("aiObsEvals.annotations.state"),
    subtitle: t("aiObsEvals.annotations.stateSub"),
    key: "status",
    width: 130,
    align: "center" as const,
    render: (row: Annotation) =>
      h(
        NTag,
        {
          size: "small",
          bordered: false,
          type: row.status === "open" ? "warning" : "success",
        },
        () => row.status,
      ),
  },
  {
    title: t("aiObsEvals.annotations.time"),
    subtitle: t("aiObsEvals.annotations.timeSub"),
    key: "createdAt",
    width: 190,
    render: (row: Annotation) => timeCell(row.createdAt),
  },
]);
const annoScrollX = 130 + 180 + 110 + 110 + 130 + 190;
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('aiObsEvals.dashboard.title')"
      :subtitle="t('aiObsEvals.dashboard.subtitle')"
      icon="carbon:rule-test"
    />

    <AiObsStatPanels :stat-cards="statCards" />

    <TfoFilterSection :title="t('aiObsEvals.dashboard.selectEval')" icon="filter">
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
        <TfoSelect
          :value="selectedEvaluationId"
          :options="evaluationOptions"
          :placeholder="t('aiObsEvals.dashboard.selectEvalPlaceholder')"
          @update:value="(v: string) => (selectedEvaluationId = v)"
        />
        <TfoSelect
          :value="modelFilter"
          :options="modelOptions"
          multiple
          clearable
          :placeholder="t('aiObsEvals.filters.modelPlaceholder')"
          @update:value="(v: string[]) => (modelFilter = v)"
        />
        <TfoSelect
          :value="typeFilter"
          :options="typeOptions"
          multiple
          clearable
          :placeholder="t('aiObsEvals.filters.typePlaceholder')"
          @update:value="(v: string[]) => (typeFilter = v)"
        />
        <TfoSelect
          :value="statusFilter"
          :options="statusOptions"
          multiple
          clearable
          :placeholder="t('aiObsEvals.filters.statusPlaceholder')"
          @update:value="(v: string[]) => (statusFilter = v)"
        />
      </div>
    </TfoFilterSection>

    <TfoSectionCard
      :title="t('aiObsEvals.dashboard.distTitle')"
      icon="carbon:chart-histogram"
    >
      <template #actions>
        <span v-if="selectedEvaluation" class="tfo-badge is-info">{{
          selectedEvaluation.evaluatorName
        }}</span>
      </template>
      <TfoChartPanel
        widget-id="LLM10010"
        signal="traces"
        icon="carbon:chart-histogram"
        unit="count"
        :title="t('aiObsEvals.dashboard.distChartTitle')"
        :subtitle="t('aiObsEvals.dashboard.distChartSubtitle')"
        :description="t('aiObsEvals.dashboard.distChartDescription')"
        :option="distOption"
        :loading="loading"
        show-query-bar
        :query-collapsed="true"
        v-model:chart-type="distChartType"
      />
    </TfoSectionCard>

    <TfoDataTable
      :title="t('aiObsEvals.results.tableTitle')"
      :subtitle="t('aiObsEvals.results.tableSubtitle')"
      icon="carbon:result"
      show-count
      :count-label="t('aiObsEvals.results.countLabel')"
      :columns="resultColumns"
      :data="results"
      :loading="loading"
      :row-key="(row: EvalResult) => row.id"
      :scroll-x="resultScrollX"
      exportable
      export-filename="ai-obs-eval-results"
    />

    <TfoDataTable
      :title="t('aiObsEvals.evaluations.tableTitle')"
      :subtitle="t('aiObsEvals.evaluations.tableSubtitle')"
      icon="carbon:rule-test"
      show-count
      :count-label="t('aiObsEvals.evaluations.countLabel')"
      :columns="evalColumns"
      :data="evaluations"
      :loading="loading"
      :row-key="(row: Evaluation) => row.id"
      :scroll-x="evalScrollX"
      searchable
      :search-placeholder="t('aiObsEvals.evaluations.searchPlaceholder')"
      exportable
      export-filename="ai-obs-evaluations"
    />

    <TfoDataTable
      :title="t('aiObsEvals.annotations.tableTitle')"
      :subtitle="t('aiObsEvals.annotations.tableSubtitle')"
      icon="carbon:edit"
      show-count
      :count-label="t('aiObsEvals.annotations.countLabel')"
      :columns="annoColumns"
      :data="annotations"
      :loading="loading"
      :row-key="(row: Annotation) => row.id"
      :scroll-x="annoScrollX"
      searchable
      :search-placeholder="t('aiObsEvals.annotations.searchPlaceholder')"
      exportable
      export-filename="ai-obs-annotations"
    />
  </div>
</template>
