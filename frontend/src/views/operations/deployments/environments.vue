<script setup lang="ts">
/**
 * Deployments → Environments — per-environment deploy status & health, derived
 * from the deployment feed. TFO-standard page: header → stat row → filter →
 * bar chart (deploys by environment) → datatable.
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

interface EnvRow {
  environment: string;
  total: number;
  success: number;
  failed: number;
  running: number;
  successRate: number;
  latestVersion: string;
  lastDeploy: string | null;
  health: "healthy" | "degraded" | "deploying";
}

const envRows = computed<EnvRow[]>(() => {
  const byEnv = new Map<string, Deployment[]>();
  for (const d of deployments.value) {
    if (!d.environment) continue;
    (byEnv.get(d.environment) ?? byEnv.set(d.environment, []).get(d.environment)!).push(d);
  }
  const rows: EnvRow[] = [];
  for (const [environment, list] of byEnv) {
    const success = list.filter((d) => d.status === "success").length;
    const failed = list.filter((d) => DEGRADED.includes(d.status)).length;
    const running = list.filter((d) => d.status === "running" || d.status === "queued").length;
    const sorted = [...list].sort(
      (a, b) => new Date(b.startedAt ?? b.createdAt).getTime() - new Date(a.startedAt ?? a.createdAt).getTime(),
    );
    rows.push({
      environment, total: list.length, success, failed, running,
      successRate: list.length ? Math.round((success / list.length) * 100) : 0,
      latestVersion: sorted[0]?.version ?? "—",
      lastDeploy: sorted[0]?.startedAt ?? sorted[0]?.createdAt ?? null,
      health: running > 0 ? "deploying" : failed > 0 ? "degraded" : "healthy",
    });
  }
  return rows.sort((a, b) => b.total - a.total);
});

const filteredRows = computed<EnvRow[]>(() => {
  const q = search.value.trim().toLowerCase();
  return envRows.value.filter((r) => {
    if (envFilter.value.length && !envFilter.value.includes(r.environment)) return false;
    if (statusFilter.value.length) {
      const hasStatus = deployments.value.some(
        (d) => d.environment === r.environment && statusFilter.value.includes(d.status),
      );
      if (!hasStatus) return false;
    }
    if (q && !r.environment.toLowerCase().includes(q)) return false;
    return true;
  });
});

const envOptions = computed<SelectOption[]>(() =>
  [...new Set(deployments.value.map((d) => d.environment).filter(Boolean))].sort().map((e) => ({ label: e, value: e })),
);
const statusOptions = computed<SelectOption[]>(() =>
  (["queued", "running", "success", "failed", "rolled_back"] as DeploymentStatus[]).map((s) => ({
    label: t(`operations.deployments.status.${s}`), value: s,
  })),
);

const statCards = computed(() => [
  { label: t("operations.deployments.environments.statEnvironments"), value: envRows.value.length, icon: "carbon:cloud", valueColor: "#3b82f6" },
  { label: t("operations.deployments.environments.statDeploys"), value: deployments.value.length, icon: "carbon:rocket", valueColor: "#8b5cf6" },
  {
    label: t("operations.deployments.environments.statSuccessRate"),
    value: `${envRows.value.length ? Math.round(envRows.value.reduce((s, r) => s + r.successRate, 0) / envRows.value.length) : 0}%`,
    icon: "carbon:checkmark-outline", valueColor: "#22c55e",
  },
  { label: t("operations.deployments.environments.statFailed"), value: envRows.value.reduce((s, r) => s + r.failed, 0), icon: "carbon:close-outline", valueColor: "#ef4444" },
]);

const chartOption = computed<EChartsOption>(() => ({
  tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, confine: true },
  xAxis: { type: "category", data: envRows.value.map((r) => r.environment), axisLabel: { fontSize: 10 } },
  yAxis: { type: "value" },
  series: [
    { name: t("operations.deployments.environments.success"), type: "bar", stack: "env", data: envRows.value.map((r) => r.success), itemStyle: { color: "#22c55e" } },
    { name: t("operations.deployments.environments.running"), type: "bar", stack: "env", data: envRows.value.map((r) => r.running), itemStyle: { color: "#3b82f6" } },
    { name: t("operations.deployments.environments.failed"), type: "bar", stack: "env", data: envRows.value.map((r) => r.failed), itemStyle: { color: "#ef4444" } },
  ],
}));

const columns = computed<DataTableColumn<EnvRow>[]>(() => [
  { title: t("operations.deployments.environments.colEnv"), subtitle: t("operations.deployments.environments.colEnvSub"), key: "environment", minWidth: 180,
    render: (r) => h("span", { style: { fontWeight: 600 } }, r.environment) },
  { title: t("operations.deployments.environments.colHealth"), subtitle: t("operations.deployments.environments.colHealthSub"), key: "health", width: 140,
    render: (r) => h(TfoBadge, { variant: r.health === "healthy" ? "success" : r.health === "degraded" ? "error" : "info" },
      { default: () => t(`operations.deployments.environments.health.${r.health}`) }) },
  { title: t("operations.deployments.environments.colDeploys"), subtitle: t("operations.deployments.environments.colDeploysSub"), key: "total", width: 110, align: "right",
    render: (r) => h("span", { style: { fontWeight: 600 } }, String(r.total)) },
  { title: t("operations.deployments.environments.colSuccessRate"), subtitle: t("operations.deployments.environments.colSuccessRateSub"), key: "successRate", width: 130, align: "right",
    render: (r) => h("span", { style: { color: r.successRate >= 90 ? "#22c55e" : r.successRate >= 70 ? "#f59e0b" : "#ef4444", fontWeight: 700 } }, `${r.successRate}%`) },
  { title: t("operations.deployments.environments.colVersion"), subtitle: t("operations.deployments.environments.colVersionSub"), key: "latestVersion", width: 130,
    render: (r) => h("span", { style: { fontFamily: "monospace", fontSize: "12px" } }, r.latestVersion) },
  { title: t("operations.deployments.environments.colLastDeploy"), subtitle: t("operations.deployments.environments.colLastDeploySub"), key: "lastDeploy", width: 200,
    render: (r) => timeCell(r.lastDeploy) },
]);
</script>

<template>
  <div class="ops-subpage">
    <TfoPageHeader :title="t('operations.deployments.environments.title')" :subtitle="t('operations.deployments.environments.subtitle')" icon="carbon:cloud">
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

    <TfoFilterSection :title="t('operations.deployments.environments.filterTitle')" icon="filter">
      <div class="filter-row">
        <TfoTextInput v-model:value="search" :placeholder="t('operations.deployments.environments.searchPlaceholder')" class="ops-filter__search" />
        <TfoSelect v-model:value="envFilter" multiple clearable :options="envOptions" :placeholder="t('operations.deployments.environments.allEnvironments')" class="ops-filter__select" />
        <TfoSelect v-model:value="statusFilter" multiple clearable :options="statusOptions" :placeholder="t('operations.deployments.environments.allStatuses')" class="ops-filter__select" />
      </div>
    </TfoFilterSection>

    <TfoSectionCard :title="t('operations.deployments.environments.chartTitle')" icon="carbon:chart-bar">
      <TfoChartPanel widget-id="DEP10101" signal="events" icon="chart-bar" unit="deploys" chart-type="bar"
        :title="t('operations.deployments.environments.chartTitle')" :subtitle="t('operations.deployments.environments.chartSubtitle')"
        :description="t('operations.deployments.environments.chartSubtitle')" :option="chartOption" :loading="loading" show-query-bar :query-collapsed="true" />
    </TfoSectionCard>

    <TfoSectionCard :title="t('operations.deployments.environments.tableTitle')" icon="carbon:cloud">
      <TfoDataTable :columns="columns" :data="filteredRows" :row-key="(r: EnvRow) => r.environment" size="small" :scroll-x="900" :loading="loading"
        show-count :count-label="t('operations.deployments.environments.countLabel')" searchable :search-placeholder="t('operations.deployments.environments.searchPlaceholder')"
        :search-columns="['environment', 'latestVersion']" exportable export-filename="deployment-environments" />
    </TfoSectionCard>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/operations/subpages.scss"></style>
