import { defineStore } from 'pinia';
import { ref } from 'vue';
import { dbMonitoringAwsDynamodbApi } from '@/api/db-monitoring-aws-dynamodb';
import type {
  AwsDynamodbInstance,
  DynamoDBTable,
  DynamoDBMetricPoint,
  DynamoDBAlertRule,
  DynamoDBCapacityData,
  DynamoDBIndexMetrics,
} from '@/types/db-monitoring-aws-dynamodb';

export const useDbAwsDynamodbStore = defineStore('db-aws-dynamodb', () => {
  const instances = ref<AwsDynamodbInstance[]>([]);
  const selectedInstance = ref<AwsDynamodbInstance | null>(null);
  const tables = ref<DynamoDBTable[]>([]);
  const selectedTable = ref<DynamoDBTable | null>(null);
  const tableMetrics = ref<DynamoDBMetricPoint[]>([]);
  const indexMetrics = ref<DynamoDBIndexMetrics | null>(null);
  const capacityData = ref<DynamoDBCapacityData | null>(null);
  const alerts = ref<DynamoDBAlertRule[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const totalTables = ref(0);
  const filters = ref<{ region?: string; billingMode?: string; instanceId?: string }>({});
  const pagination = ref<{ page: number; pageSize: number }>({ page: 1, pageSize: 20 });

  async function fetchInstances() {
    loading.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringAwsDynamodbApi.listInstances();
      instances.value = result.instances;
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  function selectInstance(instance: AwsDynamodbInstance | null) {
    selectedInstance.value = instance;
  }

  async function fetchTables() {
    loading.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringAwsDynamodbApi.listTables({
        ...filters.value,
        ...pagination.value,
      });
      tables.value = result.items;
      totalTables.value = result.total;
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchTableDetail(tableId: string) {
    loading.value = true;
    error.value = null;
    try {
      selectedTable.value = await dbMonitoringAwsDynamodbApi.getTable(tableId);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchTableMetrics(tableId: string, params: { metricNames: string[]; from?: string; to?: string; step?: number; rollup?: string }) {
    loading.value = true;
    try {
      tableMetrics.value = await dbMonitoringAwsDynamodbApi.getTableMetrics(tableId, params);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchIndexMetrics(tableId: string, params?: { indexName?: string; from?: string; to?: string }) {
    loading.value = true;
    try {
      indexMetrics.value = await dbMonitoringAwsDynamodbApi.getTableIndexes(tableId, params);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchCapacity(tableId: string, params?: { from?: string; to?: string }) {
    loading.value = true;
    try {
      capacityData.value = await dbMonitoringAwsDynamodbApi.getTableCapacity(tableId, params);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function fetchAlerts(tableId: string) {
    loading.value = true;
    try {
      alerts.value = await dbMonitoringAwsDynamodbApi.getTableAlerts(tableId);
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  function setFilters(newFilters: typeof filters.value) {
    filters.value = { ...filters.value, ...newFilters };
    pagination.value.page = 1;
  }

  function setPagination(page: number, pageSize?: number) {
    pagination.value.page = page;
    if (pageSize) pagination.value.pageSize = pageSize;
  }

  return {
    instances, selectedInstance, tables, selectedTable, tableMetrics,
    indexMetrics, capacityData, alerts, loading, error, totalTables,
    filters, pagination,
    fetchInstances, selectInstance, fetchTables, fetchTableDetail,
    fetchTableMetrics, fetchIndexMetrics, fetchCapacity, fetchAlerts,
    setFilters, setPagination,
  };
});
