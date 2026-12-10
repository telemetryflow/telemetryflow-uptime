<script setup lang="ts">
/**
 * Error Tracking → Performance Impact — transactions (culprits) ranked by error
 * volume & user impact, derived from the issue feed. TFO-standard page:
 * header → stat row → filter → bar chart (top transactions by events) → datatable.
 */
import { computed, h, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumn, SelectOption } from "naive-ui";
import type { EChartsOption } from "echarts";
import {
  TfoPageHeader, TfoStatCard, TfoSectionCard, TfoFilterSection, TfoSelect,
  TfoTextInput, TfoDataTable, TfoButton, TfoBadge, TfoChartPanel, TfoIcon,
} from "@/platform";
import { errorTrackingApi, type ErrorIssue, type IssueLevel } from "@/api/error-tracking";

const { t } = useI18n();
const loading = ref(false);
const issues = ref<ErrorIssue[]>([]);

const search = ref("");
const levelFilter = ref<IssueLevel[]>([]);
const projectFilter = ref<string[]>([]);

const LEVEL_BADGE: Record<string, "success" | "warning" | "error" | "info" | "default"> = {
  fatal: "error", error: "error", warning: "warning", info: "info", debug: "default",
};

async function load() {
  loading.value = true;
  try {
    const res = await errorTrackingApi.listIssues();
    issues.value = res.data;
  } finally {
    loading.value = false;
  }
}
onMounted(load);

interface TxnRow {
  transaction: string;
  project: string;
  level: IssueLevel;
  issues: number;
  events: number;
  users: number;
  errorRate: number;
}

const txnRows = computed<TxnRow[]>(() => {
  const byTxn = new Map<string, ErrorIssue[]>();
  for (const i of issues.value) {
    const key = i.culprit || i.title;
    if (!key) continue;
    (byTxn.get(key) ?? byTxn.set(key, []).get(key)!).push(i);
  }
  const totalEvents = issues.value.reduce((s, i) => s + i.events, 0) || 1;
  const rows: TxnRow[] = [];
  for (const [transaction, list] of byTxn) {
    const events = list.reduce((s, i) => s + i.events, 0);
    const users = list.reduce((s, i) => s + i.users, 0);
    const worst = list.reduce<IssueLevel>((acc, i) => {
      const order: IssueLevel[] = ["debug", "info", "warning", "error", "fatal"];
      return order.indexOf(i.level) > order.indexOf(acc) ? i.level : acc;
    }, "debug");
    rows.push({
      transaction,
      project: list[0]?.project?.service ?? "—",
      level: worst,
      issues: list.length,
      events,
      users,
      errorRate: Math.round((events / totalEvents) * 1000) / 10,
    });
  }
  return rows.sort((a, b) => b.events - a.events);
});

const filteredRows = computed<TxnRow[]>(() => {
  const q = search.value.trim().toLowerCase();
  return txnRows.value.filter((r) => {
    if (levelFilter.value.length && !levelFilter.value.includes(r.level)) return false;
    if (projectFilter.value.length && !projectFilter.value.includes(r.project)) return false;
    if (q && !(r.transaction.toLowerCase().includes(q) || r.project.toLowerCase().includes(q))) return false;
    return true;
  });
});

const levelOptions = computed<SelectOption[]>(() =>
  (["fatal", "error", "warning", "info", "debug"] as IssueLevel[]).map((l) => ({
    label: t(`operations.errorTracking.performance.level.${l}`), value: l,
  })),
);
const projectOptions = computed<SelectOption[]>(() =>
  [...new Set(txnRows.value.map((r) => r.project).filter(Boolean))].sort().map((p) => ({ label: p, value: p })),
);

const statCards = computed(() => {
  const txns = txnRows.value.length;
  const events = issues.value.reduce((s, i) => s + i.events, 0);
  const users = issues.value.reduce((s, i) => s + i.users, 0);
  const fatal = issues.value.filter((i) => i.level === "fatal" || i.level === "error").length;
  return [
    { label: t("operations.errorTracking.performance.statTransactions"), value: txns, icon: "carbon:flow", valueColor: "#3b82f6" },
    { label: t("operations.errorTracking.performance.statEvents"), value: events.toLocaleString(), icon: "carbon:warning-alt", valueColor: "#f59e0b" },
    { label: t("operations.errorTracking.performance.statUsers"), value: users.toLocaleString(), icon: "carbon:user-multiple", valueColor: "#8b5cf6" },
    { label: t("operations.errorTracking.performance.statCritical"), value: fatal, icon: "carbon:misuse", valueColor: "#ef4444" },
  ];
});

// Top 12 transactions by error events — categorical bar chart.
const chartOption = computed<EChartsOption>(() => {
  const top = filteredRows.value.slice(0, 12);
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, confine: true },
    grid: undefined,
    xAxis: { type: "category", data: top.map((r) => r.transaction), axisLabel: { fontSize: 9, interval: 0, rotate: 30, width: 90, overflow: "truncate" } },
    yAxis: { type: "value" },
    series: [
      { name: t("operations.errorTracking.performance.events"), type: "bar", data: top.map((r) => r.events), itemStyle: { color: "#f59e0b" } },
      { name: t("operations.errorTracking.performance.users"), type: "bar", data: top.map((r) => r.users), itemStyle: { color: "#8b5cf6" } },
    ],
  };
});

const columns = computed<DataTableColumn<TxnRow>[]>(() => [
  { title: t("operations.errorTracking.performance.colTransaction"), subtitle: t("operations.errorTracking.performance.colTransactionSub"), key: "transaction", minWidth: 260,
    render: (r) => h("span", { style: { fontWeight: 600, fontFamily: "monospace", fontSize: "12px" } }, r.transaction) },
  { title: t("operations.errorTracking.performance.colProject"), subtitle: t("operations.errorTracking.performance.colProjectSub"), key: "project", width: 160 },
  { title: t("operations.errorTracking.performance.colLevel"), subtitle: t("operations.errorTracking.performance.colLevelSub"), key: "level", width: 120,
    render: (r) => h(TfoBadge, { variant: LEVEL_BADGE[r.level] ?? "default" },
      { default: () => t(`operations.errorTracking.performance.level.${r.level}`) }) },
  { title: t("operations.errorTracking.performance.colIssues"), subtitle: t("operations.errorTracking.performance.colIssuesSub"), key: "issues", width: 100, align: "right",
    render: (r) => String(r.issues) },
  { title: t("operations.errorTracking.performance.colEvents"), subtitle: t("operations.errorTracking.performance.colEventsSub"), key: "events", width: 120, align: "right",
    render: (r) => h("span", { style: { fontWeight: 600 } }, r.events.toLocaleString()) },
  { title: t("operations.errorTracking.performance.colUsers"), subtitle: t("operations.errorTracking.performance.colUsersSub"), key: "users", width: 110, align: "right",
    render: (r) => r.users.toLocaleString() },
  { title: t("operations.errorTracking.performance.colErrorRate"), subtitle: t("operations.errorTracking.performance.colErrorRateSub"), key: "errorRate", width: 120, align: "right",
    render: (r) => h("span", { style: { color: r.errorRate >= 20 ? "#ef4444" : r.errorRate >= 5 ? "#f59e0b" : "#22c55e", fontWeight: 700 } }, `${r.errorRate}%`) },
]);
</script>

<template>
  <div class="ops-subpage">
    <TfoPageHeader :title="t('operations.errorTracking.performance.title')" :subtitle="t('operations.errorTracking.performance.subtitle')" icon="carbon:meter">
      <template #actions>
        <TfoButton variant="ghost" size="sm" :disabled="loading" @click="load">
          <template #icon-left><TfoIcon icon="carbon:renew" /></template>
          {{ t('common.refresh') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <div class="grid grid--stats">
      <TfoStatCard v-for="(c, i) in statCards" :key="i" v-bind="c" />
    </div>

    <TfoFilterSection :title="t('operations.errorTracking.performance.filterTitle')" icon="filter">
      <div class="filter-row">
        <TfoTextInput v-model:value="search" :placeholder="t('operations.errorTracking.performance.searchPlaceholder')" class="ops-filter__search" />
        <TfoSelect v-model:value="projectFilter" multiple clearable :options="projectOptions" :placeholder="t('operations.errorTracking.performance.allProjects')" class="ops-filter__select" />
        <TfoSelect v-model:value="levelFilter" multiple clearable :options="levelOptions" :placeholder="t('operations.errorTracking.performance.allLevels')" class="ops-filter__select" />
      </div>
    </TfoFilterSection>

    <TfoSectionCard :title="t('operations.errorTracking.performance.chartTitle')" icon="carbon:chart-bar">
      <TfoChartPanel widget-id="ERR10101" signal="events" icon="chart-bar" unit="events" chart-type="bar"
        :title="t('operations.errorTracking.performance.chartTitle')" :subtitle="t('operations.errorTracking.performance.chartSubtitle')"
        :description="t('operations.errorTracking.performance.chartSubtitle')" :option="chartOption" :loading="loading" show-query-bar :query-collapsed="true" />
    </TfoSectionCard>

    <TfoSectionCard :title="t('operations.errorTracking.performance.tableTitle')" icon="carbon:meter">
      <TfoDataTable :columns="columns" :data="filteredRows" :row-key="(r: TxnRow) => r.transaction" size="small" :scroll-x="1090" :loading="loading"
        show-count :count-label="t('operations.errorTracking.performance.countLabel')" searchable :search-placeholder="t('operations.errorTracking.performance.searchPlaceholder')"
        :search-columns="['transaction', 'project']" exportable export-filename="error-performance" />
    </TfoSectionCard>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/operations/subpages.scss"></style>
