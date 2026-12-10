<script setup lang="ts">
/**
 * Deployments → Timeline — chronological deploy changelog across all services
 * & environments. TFO-standard page: header → stat row → filter → bar chart
 * (deploys per day) → datatable (newest first).
 */
import { computed, h, onMounted, ref } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumn, SelectOption } from "naive-ui";
import type { EChartsOption } from "echarts";
import {
  TfoPageHeader, TfoStatCard, TfoSectionCard, TfoFilterSection, TfoSelect,
  TfoTextInput, TfoDataTable, TfoButton, TfoBadge, TfoChartPanel, TfoIcon, timeCell,
} from "@/platform";
import { deploymentTrackingApi, type Deployment, type DeploymentStatus } from "@/api/deployment-tracking";

const { t } = useI18n();
const loading = ref(false);
const deployments = ref<Deployment[]>([]);

const search = ref("");
const envFilter = ref<string[]>([]);
const serviceFilter = ref<string[]>([]);
const statusFilter = ref<DeploymentStatus[]>([]);

const DEGRADED: DeploymentStatus[] = ["failed", "rolled_back"];
const STATUS_BADGE: Record<string, "success" | "warning" | "error" | "info" | "default"> = {
  success: "success", running: "info", queued: "warning", failed: "error", rolled_back: "error",
};

async function load() {
  loading.value = true;
  try {
    const res = await deploymentTrackingApi.listDeployments({ limit: 200 });
    deployments.value = res.data;
  } finally {
    loading.value = false;
  }
}
onMounted(load);

function eventTime(d: Deployment): string {
  return d.finishedAt ?? d.startedAt ?? d.createdAt;
}

const sorted = computed<Deployment[]>(() =>
  [...deployments.value].sort((a, b) => new Date(eventTime(b)).getTime() - new Date(eventTime(a)).getTime()),
);

const filteredRows = computed<Deployment[]>(() => {
  const q = search.value.trim().toLowerCase();
  return sorted.value.filter((d) => {
    if (envFilter.value.length && !envFilter.value.includes(d.environment)) return false;
    if (serviceFilter.value.length && !serviceFilter.value.includes(d.service)) return false;
    if (statusFilter.value.length && !statusFilter.value.includes(d.status)) return false;
    if (q && !(
      d.service.toLowerCase().includes(q) ||
      d.version.toLowerCase().includes(q) ||
      (d.commitRef ?? "").toLowerCase().includes(q)
    )) return false;
    return true;
  });
});

const envOptions = computed<SelectOption[]>(() =>
  [...new Set(deployments.value.map((d) => d.environment).filter(Boolean))].sort().map((e) => ({ label: e, value: e })),
);
const serviceOptions = computed<SelectOption[]>(() =>
  [...new Set(deployments.value.map((d) => d.service).filter(Boolean))].sort().map((s) => ({ label: s, value: s })),
);
const statusOptions = computed<SelectOption[]>(() =>
  (["queued", "running", "success", "failed", "rolled_back"] as DeploymentStatus[]).map((s) => ({
    label: t(`operations.deployments.status.${s}`), value: s,
  })),
);

const statCards = computed(() => {
  const total = deployments.value.length;
  const success = deployments.value.filter((d) => d.status === "success").length;
  const failed = deployments.value.filter((d) => DEGRADED.includes(d.status)).length;
  const active = deployments.value.filter((d) => d.status === "running" || d.status === "queued").length;
  return [
    { label: t("operations.deployments.timeline.statTotal"), value: total, icon: "carbon:rocket", valueColor: "#8b5cf6" },
    { label: t("operations.deployments.timeline.statSuccess"), value: success, icon: "carbon:checkmark-outline", valueColor: "#22c55e" },
    { label: t("operations.deployments.timeline.statFailed"), value: failed, icon: "carbon:close-outline", valueColor: "#ef4444" },
    { label: t("operations.deployments.timeline.statActive"), value: active, icon: "carbon:in-progress", valueColor: "#3b82f6" },
  ];
});

// Deploys per day, split success vs failed vs other — chronological bar chart.
const chartOption = computed<EChartsOption>(() => {
  const byDay = new Map<string, { success: number; failed: number; other: number }>();
  for (const d of deployments.value) {
    const day = eventTime(d).slice(0, 10);
    const bucket = byDay.get(day) ?? { success: 0, failed: 0, other: 0 };
    if (d.status === "success") bucket.success += 1;
    else if (DEGRADED.includes(d.status)) bucket.failed += 1;
    else bucket.other += 1;
    byDay.set(day, bucket);
  }
  const days = [...byDay.keys()].sort();
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, confine: true },
    xAxis: { type: "category", data: days, axisLabel: { fontSize: 10 } },
    yAxis: { type: "value" },
    series: [
      { name: t("operations.deployments.timeline.success"), type: "bar", stack: "d", data: days.map((k) => byDay.get(k)!.success), itemStyle: { color: "#22c55e" } },
      { name: t("operations.deployments.timeline.active"), type: "bar", stack: "d", data: days.map((k) => byDay.get(k)!.other), itemStyle: { color: "#3b82f6" } },
      { name: t("operations.deployments.timeline.failed"), type: "bar", stack: "d", data: days.map((k) => byDay.get(k)!.failed), itemStyle: { color: "#ef4444" } },
    ],
  };
});

const columns = computed<DataTableColumn<Deployment>[]>(() => [
  { title: t("operations.deployments.timeline.colWhen"), subtitle: t("operations.deployments.timeline.colWhenSub"), key: "when", width: 200,
    render: (r) => timeCell(eventTime(r)) },
  { title: t("operations.deployments.timeline.colService"), subtitle: t("operations.deployments.timeline.colServiceSub"), key: "service", minWidth: 180,
    render: (r) => h("span", { style: { fontWeight: 600 } }, r.service) },
  { title: t("operations.deployments.timeline.colVersion"), subtitle: t("operations.deployments.timeline.colVersionSub"), key: "version", width: 140,
    render: (r) => h("span", { style: { fontFamily: "monospace", fontSize: "12px" } }, r.version) },
  { title: t("operations.deployments.timeline.colEnv"), subtitle: t("operations.deployments.timeline.colEnvSub"), key: "environment", width: 130,
    render: (r) => h(TfoBadge, { variant: "info" }, { default: () => r.environment }) },
  { title: t("operations.deployments.timeline.colStatus"), subtitle: t("operations.deployments.timeline.colStatusSub"), key: "status", width: 130,
    render: (r) => h(TfoBadge, { variant: STATUS_BADGE[r.status] ?? "default" },
      { default: () => t(`operations.deployments.status.${r.status}`) }) },
  { title: t("operations.deployments.timeline.colCommit"), subtitle: t("operations.deployments.timeline.colCommitSub"), key: "commitRef", minWidth: 160,
    render: (r) => h("span", { style: { fontFamily: "monospace", fontSize: "12px" } },
      r.commitRef ?? (r.commitSha ? r.commitSha.slice(0, 8) : "—")) },
  { title: t("operations.deployments.timeline.colProvider"), subtitle: t("operations.deployments.timeline.colProviderSub"), key: "provider", width: 120,
    render: (r) => h("span", { style: { textTransform: "capitalize" } }, r.provider) },
]);
</script>

<template>
  <div class="ops-subpage">
    <TfoPageHeader :title="t('operations.deployments.timeline.title')" :subtitle="t('operations.deployments.timeline.subtitle')" icon="carbon:time">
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

    <TfoFilterSection :title="t('operations.deployments.timeline.filterTitle')" icon="filter">
      <div class="filter-row">
        <TfoTextInput v-model:value="search" :placeholder="t('operations.deployments.timeline.searchPlaceholder')" class="ops-filter__search" />
        <TfoSelect v-model:value="serviceFilter" multiple clearable :options="serviceOptions" :placeholder="t('operations.deployments.timeline.allServices')" class="ops-filter__select" />
        <TfoSelect v-model:value="envFilter" multiple clearable :options="envOptions" :placeholder="t('operations.deployments.timeline.allEnvironments')" class="ops-filter__select" />
        <TfoSelect v-model:value="statusFilter" multiple clearable :options="statusOptions" :placeholder="t('operations.deployments.timeline.allStatuses')" class="ops-filter__select" />
      </div>
    </TfoFilterSection>

    <TfoSectionCard :title="t('operations.deployments.timeline.chartTitle')" icon="carbon:chart-bar">
      <TfoChartPanel widget-id="DEP10102" signal="events" icon="chart-bar" unit="deploys" chart-type="bar"
        :title="t('operations.deployments.timeline.chartTitle')" :subtitle="t('operations.deployments.timeline.chartSubtitle')"
        :description="t('operations.deployments.timeline.chartSubtitle')" :option="chartOption" :loading="loading" show-query-bar :query-collapsed="true" />
    </TfoSectionCard>

    <TfoSectionCard :title="t('operations.deployments.timeline.tableTitle')" icon="carbon:time">
      <TfoDataTable :columns="columns" :data="filteredRows" :row-key="(r: Deployment) => r.id" size="small" :scroll-x="1060" :loading="loading"
        show-count :count-label="t('operations.deployments.timeline.countLabel')" searchable :search-placeholder="t('operations.deployments.timeline.searchPlaceholder')"
        :search-columns="['service', 'version', 'commitRef']" exportable export-filename="deployment-timeline" />
    </TfoSectionCard>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/operations/subpages.scss"></style>
