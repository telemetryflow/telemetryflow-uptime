import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { useAppStore } from "@/store/app";
import type {
  QANQuery,
  QANListParams,
  QANFilterGroup,
  QANEngine,
  QANQueryExample,
  QANTimeBucket,
  QANQueryTable,
} from "@/types/db-query-analytics";
import { listQueries, getQueryDetail, getFilterOptions } from "@/api/db-query-analytics";

export const useQANStore = defineStore("qan", () => {
  const queries = ref<QANQuery[]>([]);
  const selectedQueryId = ref<string | null>(null);
  const selectedQuery = ref<QANQuery | null>(null);
  const queryExamples = ref<QANQueryExample[]>([]);
  const queryTables = ref<QANQueryTable[]>([]);
  const queryExplain = ref<unknown>(null);
  const timeDistribution = ref<QANTimeBucket[]>([]);
  const filterGroups = ref<QANFilterGroup[]>([]);
  const loading = ref(false);
  const detailLoading = ref(false);
  const error = ref<string | null>(null);

  const total = ref(0);
  const currentPage = ref(1);
  const pageSize = ref(50);

  const engines = ref<QANEngine[]>([]);
  const schemas = ref<string[]>([]);
  const queryKinds = ref<string[]>([]);
  const instanceId = ref<string | undefined>(undefined);
  const sortField = ref("totalDurationMs");
  const sortOrder = ref<"ASC" | "DESC">("DESC");
  const searchText = ref("");

  const appStore = useAppStore();
  const timeRangeFrom = computed(() => {
    const { start } = appStore.globalTimeRange;
    return new Date(start).toISOString();
  });
  const timeRangeTo = computed(() => {
    const { end } = appStore.globalTimeRange;
    return new Date(end).toISOString();
  });

  const hasNextPage = computed(() => currentPage.value * pageSize.value < total.value);
  const hasPrevPage = computed(() => currentPage.value > 1);
  const totalPages = computed(() => Math.ceil(total.value / pageSize.value) || 1);

  const stats = computed(() => {
    const allQueries = queries.value;
    const totalCalls = allQueries.reduce((s, q) => s + q.calls, 0);
    const totalDuration = allQueries.reduce((s, q) => s + q.totalDurationMs, 0);
    const avgLatency = totalCalls > 0 ? totalDuration / totalCalls : 0;
    const slowQueries = allQueries.filter((q) => q.maxDurationMs > 1000).length;
    const totalRowsExamined = allQueries.reduce((s, q) => s + q.rowsExamined, 0);
    const noIndexCount = allQueries.filter((q) => q.noIndexUsed).length;
    const maxLatency = allQueries.reduce((m, q) => Math.max(m, q.maxDurationMs), 0);
    const totalLoadMs = allQueries.reduce((s, q) => s + q.totalDurationMs, 0);
    const uniqueSchemas = new Set(allQueries.map((q) => q.schema)).size;
    const uniqueEngines = new Set(allQueries.map((q) => q.engine)).size;
    return {
      totalQueries: total.value || allQueries.length,
      totalCalls,
      avgLatency,
      slowQueries,
      totalRowsExamined,
      noIndexCount,
      maxLatency,
      totalLoadMs,
      uniqueSchemas,
      uniqueEngines,
    };
  });

  const ALL_DB_ENGINES = [
    { label: 'PostgreSQL', value: 'postgresql' },
    { label: 'MySQL', value: 'mysql' },
    { label: 'MariaDB', value: 'mariadb' },
    { label: 'Percona', value: 'percona' },
    { label: 'ClickHouse', value: 'clickhouse' },
    { label: 'MongoDB Community', value: 'mongodb' },
    { label: 'MongoDB Atlas', value: 'mongodb-atlas' },
    { label: 'CockroachDB', value: 'cockroachdb' },
    { label: 'TimescaleDB', value: 'timescaledb' },
    { label: 'MSSQL', value: 'mssql' },
    { label: 'SQLite3', value: 'sqlite3' },
    { label: 'AWS RDS MySQL', value: 'rds-mysql' },
    { label: 'AWS Aurora MySQL', value: 'aurora-mysql' },
    { label: 'AWS Aurora PostgreSQL', value: 'aurora-postgresql' },
    { label: 'AWS DynamoDB', value: 'dynamodb' },
    { label: 'RDS MariaDB', value: 'rds-mariadb' },
  ];

  const engineOptions = computed(() => {
    const group = filterGroups.value.find((g) => g.name === "Engine");
    if (group) {
      return group.values.map((v) => ({ label: `${v.value} (${v.count})`, value: v.value }));
    }
    // Fallback: merge static list with any engines present in loaded queries
    const loadedEngines = [...new Set(queries.value.map((q) => q.engine))];
    const merged = [...new Set([...ALL_DB_ENGINES.map((e) => e.value), ...loadedEngines])];
    return merged.map((e) => {
      const meta = ALL_DB_ENGINES.find((a) => a.value === e);
      return { label: meta?.label ?? e, value: e };
    });
  });

  const schemaOptions = computed(() => {
    const group = filterGroups.value.find((g) => g.name === "Schema");
    if (group) return group.values.map((v) => ({ label: `${v.value} (${v.count})`, value: v.value }));
    return [...new Set(queries.value.map((q) => q.schema))].filter(Boolean).map((s) => ({ label: s, value: s }));
  });

  const queryKindOptions = computed(() => {
    const group = filterGroups.value.find((g) => g.name === "Query Kind");
    if (group) return group.values.map((v) => ({ label: `${v.value} (${v.count})`, value: v.value }));
    return [...new Set(queries.value.map((q) => q.queryKind).filter(Boolean))].map((k) => ({ label: k, value: k }));
  });

  const sortFieldMap: Record<string, string> = {
    totalDurationMs: "total_time_us",
    avgDurationMs: "avg_time_us",
    maxDurationMs: "max_time_us",
    calls: "calls",
    rowsExamined: "rows_examined",
    loadPercentage: "total_time_us",
    queryRatio: "calls",
  };

  async function fetchQueries() {
    loading.value = true;
    error.value = null;
    try {
      const backendSort = sortFieldMap[sortField.value] ?? "total_time_us";
      const params: QANListParams = {
        engine: engines.value.length === 1 ? engines.value[0] : undefined,
        engines: engines.value.length > 1 ? engines.value : undefined,
        instanceId: instanceId.value,
        schema: schemas.value.length === 1 ? schemas.value[0] : undefined,
        schemas: schemas.value.length > 1 ? schemas.value : undefined,
        queryKinds: queryKinds.value.length ? queryKinds.value : undefined,
        search: searchText.value || undefined,
        sort: backendSort,
        order: sortOrder.value,
        page: currentPage.value,
        pageSize: pageSize.value,
        from: timeRangeFrom.value,
        to: timeRangeTo.value,
      };
      const response = await listQueries(params);
      queries.value = response.queries;
      total.value = response.pagination.total;
      if (response.filters) filterGroups.value = response.filters;
    } catch (e: any) {
      error.value = e.message ?? "Failed to fetch queries";
      queries.value = [];
      total.value = 0;
    } finally {
      loading.value = false;
    }
  }

  async function fetchQueryDetail(queryId: string, engine?: QANEngine) {
    selectedQueryId.value = queryId;
    detailLoading.value = true;
    error.value = null;
    try {
      const detail = await getQueryDetail(queryId, {
        // Engine MUST be the clicked row's engine — identical SQL text (or the
        // same database_name) on different DBMS types shares query_id, so
        // without this the detail merges stats across engines.
        engine: engine ?? (engines.value.length === 1 ? engines.value[0] : undefined),
        instanceId: instanceId.value,
        from: timeRangeFrom.value,
        to: timeRangeTo.value,
      });
      selectedQuery.value = detail.query;
      queryExamples.value = detail.examples;
      queryTables.value = detail.tables ?? [];
      queryExplain.value = detail.explain;
      timeDistribution.value = detail.timeDistribution ?? [];
    } catch (e: any) {
      error.value = e.message ?? "Failed to fetch query detail";
    } finally {
      detailLoading.value = false;
    }
  }

  async function fetchFilters() {
    try {
      const filters = await getFilterOptions({
        engine: engines.value.length === 1 ? engines.value[0] : undefined,
        engines: engines.value.length > 1 ? [...engines.value] : undefined,
        instanceId: instanceId.value,
        from: timeRangeFrom.value,
        to: timeRangeTo.value,
      });
      filterGroups.value = filters;
    } catch {
      filterGroups.value = [];
    }
  }

  function setEngines(values: QANEngine[]) {
    engines.value = values;
    currentPage.value = 1;
    fetchQueries();
  }

  function setSchemas(values: string[]) {
    schemas.value = values;
    currentPage.value = 1;
    fetchQueries();
  }

  function setQueryKinds(values: string[]) {
    queryKinds.value = values;
    currentPage.value = 1;
    fetchQueries();
  }

  function setSearch(text: string) {
    searchText.value = text;
    currentPage.value = 1;
    fetchQueries();
  }

  function setSort(field: string, order: "ASC" | "DESC") {
    sortField.value = field;
    sortOrder.value = order;
    fetchQueries();
  }

  function setPage(page: number) {
    currentPage.value = page;
    fetchQueries();
  }

  function setInstanceId(id: string | undefined) {
    instanceId.value = id;
    currentPage.value = 1;
    fetchQueries();
  }

  function clearSelection() {
    selectedQueryId.value = null;
    selectedQuery.value = null;
    queryExamples.value = [];
    queryTables.value = [];
    queryExplain.value = null;
    timeDistribution.value = [];
  }

  const activeFilterCount = computed(() => {
    let c = 0;
    if (searchText.value) c++;
    if (engines.value.length) c++;
    if (schemas.value.length) c++;
    if (queryKinds.value.length) c++;
    return c;
  });

  return {
    queries,
    selectedQueryId,
    selectedQuery,
    queryExamples,
    queryTables,
    queryExplain,
    timeDistribution,
    filterGroups,
    loading,
    detailLoading,
    error,
    total,
    currentPage,
    pageSize,
    engines,
    schemas,
    queryKinds,
    instanceId,
    sortField,
    sortOrder,
    searchText,
    hasNextPage,
    hasPrevPage,
    totalPages,
    stats,
    engineOptions,
    schemaOptions,
    queryKindOptions,
    activeFilterCount,
    fetchQueries,
    fetchQueryDetail,
    fetchFilters,
    setEngines,
    setSchemas,
    setQueryKinds,
    setSearch,
    setSort,
    setPage,
    setInstanceId,
    clearSelection,
  };
});
