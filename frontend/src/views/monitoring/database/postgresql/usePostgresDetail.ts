/**
 * usePostgresDetail — Composable owning ALL state/data logic for the
 * PostgreSQL Instance Detail page.
 *
 * Responsibilities:
 *  - Instance fetching + metrics refresh on instance / time-range change
 *  - Datatable column definitions (queries / tables / indexes)
 *  - Tab-change data loading (queries, tables, vacuum, replication, locks)
 *  - Instance delete confirmation + connection test wiring
 *
 * The composable owns onMounted / watchers; presentational tab components
 * read rendering data directly from the singleton Pinia store.
 */
import { ref, computed, onMounted, watch, h, type ComputedRef, type Ref } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { NTag, useMessage, useDialog, type DataTableColumns } from "naive-ui";
import { useDbPostgresqlStore } from "@/store/db-monitoring-postgresql";
import { useDbGlobalTimeRange } from "@/composables/useDbGlobalTimeRange";
import { formatDateTime } from "@/utils/format";
import type {
  QueryPerformance,
  TableStat,
  IndexStat,
  DatabaseInstance,
  PostgreSQLInstanceStatus,
} from "@/types/db-monitoring-postgresql";

/** Human-readable byte formatting (B / KB / MB / GB). */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

/** Map instance status to a Naive tag type for the status badge. */
export function statusColor(
  s: PostgreSQLInstanceStatus,
): "success" | "warning" | "error" | "default" {
  if (s === "healthy") return "success";
  if (s === "degraded") return "warning";
  if (s === "unreachable") return "error";
  return "default";
}

export interface UsePostgresDetailOptions {
  instanceId: ComputedRef<string> | Ref<string>;
}

export function usePostgresDetail(options: UsePostgresDetailOptions) {
  const { instanceId } = options;

  const { t } = useI18n();
  const route = useRoute();
  const router = useRouter();
  const message = useMessage();
  const dialog = useDialog();
  const store = useDbPostgresqlStore();
  const { onTimeRangeChange } = useDbGlobalTimeRange();

  const instance = computed<DatabaseInstance | null>(
    () => store.currentInstance as DatabaseInstance | null,
  );
  const activeTab = ref("overview");

  // --- Query performance columns ------------------------------------------
  const queryColumns = computed<DataTableColumns<QueryPerformance>>(() => [
    {
      title: t('monitoring.database.postgresql.queries.colQuery'),
      key: "fingerprint",
      ellipsis: { tooltip: true },
      minWidth: 220,
    },
    {
      title: t('monitoring.database.postgresql.queries.colCalls'),
      key: "calls",
      sorter: true,
      width: 110,
      render: (row) => row.calls.toLocaleString(),
    },
    {
      title: t('monitoring.database.postgresql.queries.colTotalMs'),
      key: "totalExecTimeMs",
      sorter: true,
      width: 110,
      render: (row) => row.totalExecTimeMs.toFixed(1),
    },
    {
      title: t('monitoring.database.postgresql.queries.colMeanMs'),
      key: "meanExecTimeMs",
      sorter: true,
      width: 110,
      render: (row) => row.meanExecTimeMs.toFixed(2),
    },
    {
      title: t('monitoring.database.postgresql.queries.colMaxMs'),
      key: "maxExecTimeMs",
      sorter: true,
      width: 110,
      render: (row) => row.maxExecTimeMs.toFixed(1),
    },
    {
      title: t('monitoring.database.postgresql.queries.colCacheHit'),
      key: "sharedBlksHitPct",
      sorter: true,
      width: 110,
      render: (row) => `${row.sharedBlksHitPct.toFixed(1)}%`,
    },
  ]);

  // --- Table stat columns -------------------------------------------------
  const tableColumns = computed<DataTableColumns<TableStat>>(() => [
    { title: t('monitoring.database.postgresql.tables.colSchema'), key: "schemaname", width: 120 },
    { title: t('monitoring.database.postgresql.tables.colTable'), key: "tablename", minWidth: 220, sorter: true },
    {
      title: t('monitoring.database.postgresql.tables.colLive'),
      key: "liveTup",
      width: 110,
      sorter: true,
      render: (row) => row.liveTup.toLocaleString(),
    },
    {
      title: t('monitoring.database.postgresql.tables.colDead'),
      key: "deadTup",
      width: 110,
      sorter: true,
      render: (row) => row.deadTup.toLocaleString(),
    },
    {
      title: t('monitoring.database.postgresql.tables.colDeadPct'),
      key: "deadTupleRatio",
      width: 110,
      sorter: true,
      render: (row) => `${(row.deadTupleRatio * 100).toFixed(1)}%`,
    },
    {
      title: t('monitoring.database.postgresql.tables.colTotalSize'),
      key: "totalSize",
      width: 110,
      render: (row) => formatBytes(row.totalSize),
    },
    {
      title: t('monitoring.database.postgresql.tables.colLastVacuum'),
      key: "lastVacuum",
      width: 140,
      render: (row) => (row.lastVacuum ? formatDateTime(row.lastVacuum) : "-"),
    },
  ]);

  // --- Index stat columns -------------------------------------------------
  const indexColumns = computed<DataTableColumns<IndexStat>>(() => [
    { title: t('monitoring.database.postgresql.tables.colIndex'), key: "indexname", minWidth: 220 },
    { title: t('monitoring.database.postgresql.tables.colTable'), key: "tablename", width: 180 },
    {
      title: t('monitoring.database.postgresql.tables.colScans'),
      key: "idxScan",
      width: 110,
      sorter: true,
      render: (row) => row.idxScan.toLocaleString(),
    },
    {
      title: t('monitoring.database.postgresql.tables.colBloatPct'),
      key: "bloatPct",
      width: 110,
      sorter: true,
      render: (row) => `${row.bloatPct.toFixed(1)}%`,
    },
    {
      title: t('monitoring.database.postgresql.tables.colSize'),
      key: "indexSize",
      width: 110,
      render: (row) => formatBytes(row.indexSize),
    },
    {
      title: t('monitoring.database.postgresql.tables.colUnused'),
      key: "isUnused",
      width: 110,
      render: (row) =>
        h(
          NTag,
          { type: row.isUnused ? "error" : "success", size: "small" },
          () => (row.isUnused ? t('monitoring.database.shared.yes') : t('monitoring.database.shared.no')),
        ),
    },
  ]);

  // --- Actions ------------------------------------------------------------
  function deleteInstance() {
    dialog.warning({
      title: t('monitoring.database.postgresql.detail.deleteTitle'),
      content: t('monitoring.database.postgresql.detail.deleteContent'),
      positiveText: t('monitoring.database.shared.delete'),
      onPositiveClick: async () => {
        await store.deleteInstance(instanceId.value);
        router.push({ name: "DbPostgresqlOverview" });
      },
    });
  }

  async function onTestConnection() {
    const r: any = await store.testConnection(instanceId.value);
    message.success(t('monitoring.database.postgresql.detail.testOk', { latency: r.latencyMs }));
  }

  async function handleTabChange(tab: string) {
    const id = instanceId.value;
    switch (tab) {
      case "queries":
        await store.fetchQueries(id);
        break;
      case "tables":
        await Promise.all([store.fetchTables(id), store.fetchIndexes(id)]);
        break;
      case "vacuum":
        await store.fetchVacuumStatus(id);
        break;
      case "replication":
        await store.fetchReplication(id);
        break;
      case "locks":
        await store.fetchLocks(id);
        break;
    }
  }

  // --- Lifecycle: initial load + instance switch --------------------------
  async function loadInstance(id: string) {
    await store.fetchInstance(id);
    const { from, to } = store.getTimeRangeDates();
    await store.fetchMetrics(id, { from, to, step: store.step });
  }

  onMounted(() => loadInstance(instanceId.value));

  watch(instanceId, (newId) => {
    if (newId) loadInstance(newId);
  });

  onTimeRangeChange(() => {
    if (!instanceId.value) return;
    const { from, to } = store.getTimeRangeDates();
    store.fetchMetrics(instanceId.value, { from, to, step: store.step });
    handleTabChange(activeTab.value);
  });

  return {
    route,
    router,
    store,
    instanceId,
    instance,
    activeTab,
    statusColor,
    queryColumns,
    tableColumns,
    indexColumns,
    deleteInstance,
    onTestConnection,
    handleTabChange,
  };
}
