<script setup lang="ts">
/**
 * ApplicationsTable — Service Map → Applications tab.
 * Stat row (8 TfoStatCard, real data) + TfoDataTable with resource rollups.
 * RED metrics (requestRate/errorRate/latencyP99) are null in Phase 1 → "—".
 */
import { h, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import {
  TfoIcon,
  TfoStatCard,
  TfoDataTable,
  TfoFilterSection,
  TfoSelect,
  TfoInput,
  TfoBadge,
  TfoButton,
  createActionColumn,
} from "@/platform";
import { formatBytes } from "@/utils/format";
import { getExportFilename } from "@/utils/export";
import type { ApplicationRow } from "@/api/service-map";
import { useApplicationsData } from "./useApplicationsData";

const { t } = useI18n();

const emit = defineEmits<{ "row-click": [row: ApplicationRow] }>();

const {
  loading,
  search,
  filterProvider,
  filterRegion,
  filterCluster,
  filterStatus,
  filterType,
  filterEnvironment,
  filterNamespace,
  filterApplication,
  providerOptions,
  regionOptions,
  clusterOptions,
  statusOptions,
  typeOptions,
  environmentOptions,
  namespaceOptions,
  applicationOptions,
  filteredApplications,
  stats,
  fetchApplications,
  resetFilters,
} = useApplicationsData();

const EM_DASH = "—";

// Shared null-safe formatter: null → "—", else the formatted string.
function dash(value: number | null | undefined, fmt: (n: number) => string): string {
  return value === null || value === undefined ? EM_DASH : fmt(value);
}

// ── Formatters ────────────────────────────────────────────────────────────
function fmtCpu(milli: number): string {
  // < 1 core → mC, otherwise cores with 2 decimals.
  return milli < 1000 ? `${Math.round(milli)} mC` : `${(milli / 1000).toFixed(2)} cores`;
}
function fmtMi(mi: number): string {
  return formatBytes(mi * 1024 * 1024);
}
function fmtRate(bytesPerSec: number): string {
  return `${formatBytes(bytesPerSec)}/s`;
}

// ── Type icon registry ────────────────────────────────────────────────────
// Infrastructure/role types plus a broad set of runtime/language types.
// Carbon ships very few language brand glyphs, so languages without a dedicated
// glyph fall back to a neutral code/function icon (kept visually consistent).
const TYPE_ICONS: Record<string, string> = {
  // Infra / role
  database: "carbon:data-base",
  cache: "carbon:flash",
  queue: "carbon:queued",
  web: "carbon:application-web",
  proxy: "carbon:load-balancer-application",
  k8s: "carbon:kubernetes",
  unknown: "carbon:cube",
  // Languages / runtimes (20+)
  golang: "carbon:function",
  java: "carbon:cube-view",
  node: "carbon:logo-javascript",
  javascript: "carbon:logo-javascript",
  typescript: "carbon:logo-javascript",
  python: "carbon:logo-python",
  ruby: "carbon:gem",
  php: "carbon:code",
  dotnet: "carbon:code",
  csharp: "carbon:code",
  fsharp: "carbon:code",
  rust: "carbon:settings-adjust",
  cpp: "carbon:code",
  c: "carbon:code",
  kotlin: "carbon:code",
  scala: "carbon:code",
  clojure: "carbon:code",
  elixir: "carbon:chemistry",
  erlang: "carbon:code",
  haskell: "carbon:function-math",
  swift: "carbon:bird",
  objectivec: "carbon:code",
  perl: "carbon:code",
  lua: "carbon:moon",
  dart: "carbon:code",
  r: "carbon:chart-line",
  julia: "carbon:code",
  groovy: "carbon:music",
  dotnetcore: "carbon:code",
};
const FALLBACK_ICON = "carbon:code";
function typeIcon(type: string): string {
  return TYPE_ICONS[String(type).toLowerCase()] ?? FALLBACK_ICON;
}
function typeLabel(type: string): string {
  const key = `monitoring.serviceMap.appType.${type}`;
  const translated = t(key);
  return translated === key ? type : translated;
}

// ── Status badge ──────────────────────────────────────────────────────────
function statusTagType(
  status: ApplicationRow["status"],
): "success" | "warning" | "error" | "default" {
  const map: Record<ApplicationRow["status"], "success" | "warning" | "error" | "default"> = {
    healthy: "success",
    degraded: "warning",
    unhealthy: "error",
    unknown: "default",
  };
  return map[status] ?? "default";
}
function statusLabel(status: ApplicationRow["status"]): string {
  return t(`monitoring.serviceMap.status.${status}`);
}

// ── Stat cards (8, real data) ─────────────────────────────────────────────
const statCards = computed(() => [
  { title: t("monitoring.serviceMap.app.stat.total"), value: stats.value.total, icon: "carbon:application", accent: "primary" as const },
  { title: t("monitoring.serviceMap.app.stat.ok"), value: stats.value.ok, icon: "carbon:checkmark-outline", accent: "success" as const },
  { title: t("monitoring.serviceMap.app.stat.warning"), value: stats.value.warning, icon: "carbon:warning", accent: "warning" as const },
  { title: t("monitoring.serviceMap.app.stat.sloViolation"), value: stats.value.sloViolation, icon: "carbon:warning-alt", accent: "error" as const },
  { title: t("monitoring.serviceMap.app.stat.errorsInLogs"), value: stats.value.errorsInLogs, icon: "carbon:document-error", accent: "error" as const },
  { title: t("monitoring.serviceMap.app.stat.instances"), value: `${stats.value.readyInstances}/${stats.value.totalInstances}`, icon: "carbon:container-software", accent: "info" as const, format: "none" as const },
  { title: t("monitoring.serviceMap.app.stat.restarts"), value: stats.value.restarts, icon: "carbon:restart", accent: "warning" as const },
  { title: t("monitoring.serviceMap.app.stat.namespaces"), value: stats.value.namespaces, icon: "carbon:namespace", accent: "info" as const },
]);

// ── Columns ───────────────────────────────────────────────────────────────
const columns = computed<DataTableColumns<ApplicationRow>>(() => [
  {
    title: t("monitoring.serviceMap.app.col.application"),
    subtitle: t("monitoring.serviceMap.app.colSub.application"),
    key: "name",
    width: 220,
    sorter: "default",
    render(row) {
      return h("div", { style: { display: "flex", alignItems: "center", gap: "8px" } }, [
        h(TfoIcon, { icon: typeIcon(row.type), style: { fontSize: "16px", flexShrink: 0 } }),
        h("div", { style: { minWidth: 0 } }, [
          h("div", { style: { fontWeight: 600, fontSize: "13px", lineHeight: "18px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, row.name),
          h("div", { style: { fontSize: "11px", color: "#94a3b8", lineHeight: "16px" } }, row.namespace || EM_DASH),
        ]),
      ]);
    },
  },
  {
    title: t("monitoring.serviceMap.app.col.type"),
    subtitle: t("monitoring.serviceMap.app.colSub.type"),
    key: "type",
    width: 130,
    sorter: "default",
    render(row) {
      return h("div", { style: { display: "flex", alignItems: "center", gap: "6px" } }, [
        h(TfoIcon, { icon: typeIcon(row.type), style: { fontSize: "14px", flexShrink: 0 } }),
        h("span", { style: { fontSize: "13px" } }, typeLabel(row.type)),
      ]);
    },
  },
  {
    title: t("monitoring.serviceMap.app.col.status"),
    subtitle: t("monitoring.serviceMap.app.colSub.status"),
    key: "status",
    width: 110,
    sorter: "default",
    render(row) {
      return h(NTag, { type: statusTagType(row.status), size: "small", round: true }, { default: () => statusLabel(row.status) });
    },
  },
  {
    title: t("monitoring.serviceMap.app.col.instances"),
    subtitle: t("monitoring.serviceMap.app.colSub.instances"),
    key: "instances",
    width: 110,
    sorter: (a, b) => a.instances.ready - b.instances.ready,
    render(row) {
      const ready = row.instances?.ready ?? 0;
      const total = row.instances?.total ?? 0;
      const color = ready < total ? "#f59e0b" : "#10b981";
      return h("span", { style: { color, fontWeight: 600 } }, `${ready}/${total}`);
    },
  },
  {
    title: t("monitoring.serviceMap.app.col.restarts"),
    subtitle: t("monitoring.serviceMap.app.colSub.restarts"),
    key: "restarts",
    width: 100,
    sorter: (a, b) => a.restarts - b.restarts,
    render(row) {
      const r = row.restarts ?? 0;
      return h("span", { style: { color: r > 0 ? "#ef4444" : undefined, fontWeight: r > 0 ? 600 : 400 } }, `${r}`);
    },
  },
  {
    title: t("monitoring.serviceMap.app.col.cpu"),
    subtitle: t("monitoring.serviceMap.app.colSub.cpu"),
    key: "cpu",
    width: 110,
    sorter: (a, b) => (a.cpu.usageMilli ?? -1) - (b.cpu.usageMilli ?? -1),
    render: (row) => h("span", dash(row.cpu?.usageMilli, fmtCpu)),
  },
  {
    title: t("monitoring.serviceMap.app.col.memory"),
    subtitle: t("monitoring.serviceMap.app.colSub.memory"),
    key: "memory",
    width: 110,
    sorter: (a, b) => (a.memory.usageMi ?? -1) - (b.memory.usageMi ?? -1),
    render: (row) => h("span", dash(row.memory?.usageMi, fmtMi)),
  },
  {
    title: t("monitoring.serviceMap.app.col.disk"),
    subtitle: t("monitoring.serviceMap.app.colSub.disk"),
    key: "disk",
    width: 110,
    sorter: (a, b) => (a.disk.usedMi ?? -1) - (b.disk.usedMi ?? -1),
    render: (row) => h("span", dash(row.disk?.usedMi, fmtMi)),
  },
  {
    title: t("monitoring.serviceMap.app.col.network"),
    subtitle: t("monitoring.serviceMap.app.colSub.network"),
    key: "network",
    width: 110,
    sorter: (a, b) => (a.network.ioBytesPerSec ?? -1) - (b.network.ioBytesPerSec ?? -1),
    render: (row) => h("span", dash(row.network?.ioBytesPerSec, fmtRate)),
  },
  {
    title: t("monitoring.serviceMap.app.col.errors"),
    subtitle: t("monitoring.serviceMap.app.colSub.errors"),
    key: "errorRate",
    width: 90,
    render: (row) => h("span", { style: { color: "#475569" } }, dash(row.errorRate, (n) => `${n}`)),
  },
  {
    title: t("monitoring.serviceMap.app.col.latency"),
    subtitle: t("monitoring.serviceMap.app.colSub.latency"),
    key: "latencyP99",
    width: 100,
    render: (row) => h("span", { style: { color: "#475569" } }, dash(row.latencyP99, (n) => `${n}`)),
  },
  {
    title: t("monitoring.serviceMap.app.col.upstreams"),
    subtitle: t("monitoring.serviceMap.app.colSub.upstreams"),
    key: "upstreams",
    width: 110,
    sorter: (a, b) => (a.upstreams ?? -1) - (b.upstreams ?? -1),
    render: (row) => h("span", dash(row.upstreams, (n) => `${n}`)),
  },
  createActionColumn<ApplicationRow>(
    [{ key: "view", icon: "carbon:magnify", label: t("monitoring.serviceMap.viewDetails") }],
    (key, row) => {
      if (key === "view") emit("row-click", row);
    },
    { title: t("monitoring.serviceMap.action") },
  ),
]);

// Sum of column widths (real): 220+130+110+110+100+110+110+110+110+90+100+110+80
const SCROLL_X = 1490;

function onRefresh() {
  resetFilters();
  fetchApplications();
}

onMounted(fetchApplications);
</script>

<template>
  <div class="applications-tab">
    <!-- Stat row (MANDATORY & FIRST) -->
    <div class="grid grid--stats">
      <TfoStatCard
        v-for="(card, index) in statCards"
        :key="`app-stat-${index}`"
        v-bind="card"
      />
    </div>

    <!-- Filters -->
    <TfoFilterSection
      :title="t('monitoring.serviceMap.filtersTitle')"
      icon="filter"
      collapsible
    >
      <template #actions>
        <TfoBadge :variant="filteredApplications.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredApplications.length }}</span>
        </TfoBadge>
        <div class="filter-buttons">
          <TfoButton
            variant="primary"
            size="sm"
            :disabled="loading"
            @click="fetchApplications"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:checkmark" :size="14" />
            </template>
            {{ t('common.apply') }}
          </TfoButton>
          <TfoButton
            variant="secondary"
            size="sm"
            :disabled="loading"
            @click="onRefresh"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:renew" :size="14" />
            </template>
            {{ t('common.refresh') }}
          </TfoButton>
        </div>
      </template>
      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:search" />
            {{ t('common.search') }}
          </label>
          <TfoInput
            v-model="search"
            icon="carbon:search"
            :placeholder="t('monitoring.serviceMap.app.searchPlaceholder')"
            class="filter-select"
          />
        </div>
        <div v-if="providerOptions.length" class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:cloud" />
            {{ t('monitoring.serviceMap.providerLabel') }}
          </label>
          <TfoSelect
            v-model:value="filterProvider"
            :options="providerOptions"
            :placeholder="t('monitoring.serviceMap.allProviders')"
            size="small"
            class="filter-select"
            clearable
            multiple
          />
        </div>
        <div v-if="regionOptions.length" class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:location" />
            {{ t('monitoring.serviceMap.regionLabel') }}
          </label>
          <TfoSelect
            v-model:value="filterRegion"
            :options="regionOptions"
            :placeholder="t('monitoring.serviceMap.allRegions')"
            size="small"
            class="filter-select"
            clearable
            multiple
          />
        </div>
        <div v-if="clusterOptions.length" class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:kubernetes" />
            {{ t('monitoring.serviceMap.clusterLabel') }}
          </label>
          <TfoSelect
            v-model:value="filterCluster"
            :options="clusterOptions"
            :placeholder="t('monitoring.serviceMap.allClusters')"
            size="small"
            class="filter-select"
            clearable
            multiple
          />
        </div>
        <div v-if="statusOptions.length" class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:pulse" />
            {{ t('monitoring.serviceMap.statusLabel') }}
          </label>
          <TfoSelect
            v-model:value="filterStatus"
            :options="statusOptions"
            :placeholder="t('monitoring.serviceMap.allStatuses')"
            size="small"
            class="filter-select"
            clearable
            multiple
          />
        </div>
        <div v-if="typeOptions.length" class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:categories" />
            {{ t('monitoring.serviceMap.typeLabel') }}
          </label>
          <TfoSelect
            v-model:value="filterType"
            :options="typeOptions"
            :placeholder="t('monitoring.serviceMap.allTypes')"
            size="small"
            class="filter-select"
            clearable
            multiple
          />
        </div>
        <div v-if="environmentOptions.length" class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:deployment-unit-technical" />
            {{ t('monitoring.serviceMap.environmentLabel') }}
          </label>
          <TfoSelect
            v-model:value="filterEnvironment"
            :options="environmentOptions"
            :placeholder="t('monitoring.serviceMap.allEnvironments')"
            size="small"
            class="filter-select"
            clearable
            multiple
          />
        </div>
        <div v-if="namespaceOptions.length" class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:namespace" />
            {{ t('monitoring.serviceMap.namespaceLabel') }}
          </label>
          <TfoSelect
            v-model:value="filterNamespace"
            :options="namespaceOptions"
            :placeholder="t('monitoring.serviceMap.allNamespaces')"
            size="small"
            class="filter-select"
            clearable
            multiple
          />
        </div>
        <div v-if="applicationOptions.length" class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:application" />
            {{ t('monitoring.serviceMap.applicationLabel') }}
          </label>
          <TfoSelect
            v-model:value="filterApplication"
            :options="applicationOptions"
            :placeholder="t('monitoring.serviceMap.allApplications')"
            size="small"
            class="filter-select"
            clearable
            multiple
          />
        </div>
      </div>
    </TfoFilterSection>

    <!-- datatableId: SVM30003 -->
    <TfoDataTable
      :title="t('monitoring.serviceMap.app.tableTitle')"
      :subtitle="t('monitoring.serviceMap.app.tableSubtitle')"
      icon="carbon:application"
      show-count
      :count-label="t('monitoring.serviceMap.app.countLabel')"
      searchable
      :search-placeholder="t('monitoring.serviceMap.app.searchPlaceholder')"
      exportable
      :export-filename="getExportFilename('service-map-applications')"
      :columns="columns"
      :data="filteredApplications"
      :row-key="(row: ApplicationRow) => row.id"
      :scroll-x="SCROLL_X"
      :loading="loading"
      clickable
      size="small"
      @row-click="(row: ApplicationRow) => emit('row-click', row)"
    />
  </div>
</template>
