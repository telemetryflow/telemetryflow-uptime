import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { dbMonitoringTimescaledbApi } from '@/api/db-monitoring-timescaledb';
import type {
  TimescaledbInstance,
  TimescaledbOverviewStats,
  HypertableInfo,
  ContinuousAggregateInfo,
  CompressionStat,
  RetentionPolicy,
  JobInfo,
  DataNodeInfo,
} from '@/types/db-monitoring-timescaledb';

export const useDbTimescaledbStore = defineStore('db-timescaledb', () => {
  // ── State ─────────────────────────────────────────────────────────────────
  const instances = ref<TimescaledbInstance[]>([]);
  const selectedInstance = ref<TimescaledbInstance | null>(null);
  const overviewStats = ref<TimescaledbOverviewStats | null>(null);
  const loading = ref(false);
  const error = ref<string | null>(null);

  // Instance detail tabs
  const hypertables = ref<HypertableInfo[]>([]);
  const continuousAggregates = ref<ContinuousAggregateInfo[]>([]);
  const compressionStats = ref<CompressionStat[]>([]);
  const retentionPolicies = ref<RetentionPolicy[]>([]);
  const jobs = ref<JobInfo[]>([]);
  const dataNodes = ref<DataNodeInfo[]>([]);

  // ── Computed ──────────────────────────────────────────────────────────────
  const healthyCount = computed(() => instances.value.filter((i) => i.status === 'healthy').length);
  const warningCount = computed(() => instances.value.filter((i) => i.status === 'warning').length);
  const criticalCount = computed(() => instances.value.filter((i) => i.status === 'critical').length);
  const offlineCount = computed(() => instances.value.filter((i) => i.status === 'offline').length);

  // ── Actions ───────────────────────────────────────────────────────────────

  async function fetchInstances(params?: { page?: number; limit?: number; status?: string; search?: string }) {
    loading.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringTimescaledbApi.listInstances(params);
      instances.value = result.instances;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch instances';
    } finally {
      loading.value = false;
    }
  }

  async function fetchOverviewStats() {
    try {
      overviewStats.value = await dbMonitoringTimescaledbApi.getOverviewStats();
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch overview stats';
    }
  }

  function selectInstance(instance: TimescaledbInstance | null) {
    selectedInstance.value = instance;
  }

  async function fetchInstanceDetail(id: string) {
    loading.value = true;
    error.value = null;
    try {
      selectedInstance.value = await dbMonitoringTimescaledbApi.getInstance(id);
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch instance';
    } finally {
      loading.value = false;
    }
  }

  async function fetchHypertables(instanceId: string) {
    try {
      const result = await dbMonitoringTimescaledbApi.getHypertables(instanceId);
      hypertables.value = result.hypertables;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch hypertables';
    }
  }

  async function fetchContinuousAggregates(instanceId: string) {
    try {
      const result = await dbMonitoringTimescaledbApi.getContinuousAggregates(instanceId);
      continuousAggregates.value = result.continuousAggregates;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch continuous aggregates';
    }
  }

  async function fetchCompressionStats(instanceId: string) {
    try {
      const result = await dbMonitoringTimescaledbApi.getCompressionStats(instanceId);
      compressionStats.value = result.compressionStats;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch compression stats';
    }
  }

  async function fetchRetentionPolicies(instanceId: string) {
    try {
      const result = await dbMonitoringTimescaledbApi.getRetentionPolicies(instanceId);
      retentionPolicies.value = result.retentionPolicies;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch retention policies';
    }
  }

  async function fetchJobs(instanceId: string) {
    try {
      const result = await dbMonitoringTimescaledbApi.getJobs(instanceId);
      jobs.value = result.jobs;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch jobs';
    }
  }

  async function fetchDataNodes(instanceId: string) {
    try {
      const result = await dbMonitoringTimescaledbApi.getDataNodes(instanceId);
      dataNodes.value = result.dataNodes;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to fetch data nodes';
    }
  }

  function formatBytes(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  return {
    // State
    instances,
    selectedInstance,
    overviewStats,
    loading,
    error,
    hypertables,
    continuousAggregates,
    compressionStats,
    retentionPolicies,
    jobs,
    dataNodes,
    // Computed
    healthyCount,
    warningCount,
    criticalCount,
    offlineCount,
    // Actions
    fetchInstances,
    fetchOverviewStats,
    selectInstance,
    fetchInstanceDetail,
    fetchHypertables,
    fetchContinuousAggregates,
    fetchCompressionStats,
    fetchRetentionPolicies,
    fetchJobs,
    fetchDataNodes,
    formatBytes,
  };
});
