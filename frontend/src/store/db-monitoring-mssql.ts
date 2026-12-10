import { defineStore } from "pinia";
import { ref } from "vue";
import { dbMonitoringMssqlApi } from "@/api/db-monitoring-mssql";
import type {
  MssqlInstance,
  MssqlStats,
  MssqlMetricsResponse,
  MssqlQueryStats,
  MssqlMonitoringRule,
  MssqlWaitStats,
  MssqlWaitCategory,
  MssqlWaitTrendPoint,
  MssqlMetricsQuery,
} from "@/types/db-monitoring-mssql";

export const useDbMssqlStore = defineStore("db-mssql", () => {
  const instances = ref<MssqlInstance[]>([]);
  const selectedInstance = ref<MssqlInstance | null>(null);
  const stats = ref<MssqlStats | null>(null);
  const metrics = ref<MssqlMetricsResponse | null>(null);
  const queryStats = ref<any[]>([]);
  const waitStats = ref<MssqlWaitStats[]>([]);
  const waitCategories = ref<MssqlWaitCategory[]>([]);
  const waitTrend = ref<MssqlWaitTrendPoint[]>([]);
  const rules = ref<MssqlMonitoringRule[]>([]);
  const loading = ref(false);
  const totalInstances = ref(0);
  const error = ref<string | null>(null);

  async function fetchInstances(params?: { page?: number; pageSize?: number; status?: string; search?: string }) {
    loading.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringMssqlApi.listInstances(params);
      instances.value = result.data;
      totalInstances.value = result.total;
    } catch (e: any) {
      error.value = e.message ?? "Failed to fetch instances";
    } finally {
      loading.value = false;
    }
  }

  async function fetchInstance(id: string) {
    loading.value = true;
    error.value = null;
    try {
      selectedInstance.value = await dbMonitoringMssqlApi.getInstance(id);
    } catch (e: any) {
      error.value = e.message ?? "Failed to fetch instance";
    } finally {
      loading.value = false;
    }
  }

  async function fetchStats() {
    error.value = null;
    try {
      stats.value = await dbMonitoringMssqlApi.getStats();
    } catch (e: any) {
      error.value = e.message ?? "Failed to fetch stats";
    }
  }

  async function fetchMetrics(instanceId: string, query: MssqlMetricsQuery) {
    loading.value = true;
    error.value = null;
    try {
      metrics.value = await dbMonitoringMssqlApi.getMetrics(instanceId, query);
    } catch (e: any) {
      error.value = e.message ?? "Failed to fetch metrics";
    } finally {
      loading.value = false;
    }
  }

  async function fetchQueryStats(instanceId: string, params?: { from?: string; to?: string; sort?: string; database?: string }) {
    loading.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringMssqlApi.listQueryStats(instanceId, params);
      queryStats.value = result.data || [];
    } catch (e: any) {
      error.value = e.message ?? "Failed to fetch query stats";
    } finally {
      loading.value = false;
    }
  }

  async function fetchWaitStats(instanceId: string, params?: { from?: string; to?: string; categories?: string[] }) {
    loading.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringMssqlApi.getWaitStats(instanceId, params);
      waitStats.value = result.stats;
      waitCategories.value = result.byCategory;
    } catch (e: any) {
      error.value = e.message ?? "Failed to fetch wait stats";
    } finally {
      loading.value = false;
    }
  }

  async function fetchWaitTrend(instanceId: string, params?: { from?: string; to?: string; categories?: string[] }) {
    error.value = null;
    try {
      waitTrend.value = await dbMonitoringMssqlApi.getWaitStatsTrend(instanceId, params);
    } catch (e: any) {
      error.value = e.message ?? "Failed to fetch wait trend";
    }
  }

  async function fetchRules(instanceId: string) {
    error.value = null;
    try {
      rules.value = await dbMonitoringMssqlApi.listRules(instanceId);
    } catch (e: any) {
      error.value = e.message ?? "Failed to fetch rules";
    }
  }

  function selectInstance(instance: MssqlInstance | null) {
    selectedInstance.value = instance;
  }

  return {
    instances, selectedInstance, stats, metrics, queryStats,
    waitStats, waitCategories, waitTrend, rules, loading, totalInstances, error,
    fetchInstances, fetchInstance, fetchStats, fetchMetrics,
    fetchQueryStats, fetchWaitStats, fetchWaitTrend, fetchRules, selectInstance,
  };
});
