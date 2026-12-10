import { defineStore } from 'pinia';
import { ref } from 'vue';
import { dbMonitoringPerconaApi, perconaMonitoringApi } from '@/api/db-monitoring-percona';
import type {
  PerconaInstance,
  PerconaOverviewStats,
  QueryResponseTimeMetrics,
  PXCClusterMetrics,
  PerconaThreadPoolMetrics,
  XtraBackupMetrics,
  AuditMetrics,
  PerconaUserStats,
} from '@/types/db-monitoring-percona';

export const useDbPerconaStore = defineStore('db-percona', () => {
  const instances = ref<PerconaInstance[]>([]);
  const selectedInstance = ref<PerconaInstance | null>(null);
  const overviewStats = ref<PerconaOverviewStats | null>(null);
  const queryResponseTimeMetrics = ref<QueryResponseTimeMetrics | null>(null);
  const pxcClusterMetrics = ref<PXCClusterMetrics | null>(null);
  const threadPoolMetrics = ref<PerconaThreadPoolMetrics | null>(null);
  const xtraBackupMetrics = ref<XtraBackupMetrics | null>(null);
  const auditMetrics = ref<AuditMetrics | null>(null);
  const userStats = ref<PerconaUserStats | null>(null);
  const loading = ref(false);
  const metricsLoading = ref(false);

  async function fetchInstances() {
    loading.value = true;
    try {
      const result = await dbMonitoringPerconaApi.listInstances();
      instances.value = result.instances;
    } finally {
      loading.value = false;
    }
  }

  async function fetchOverviewStats() {
    overviewStats.value = await dbMonitoringPerconaApi.getOverviewStats();
  }

  function selectInstance(instance: PerconaInstance | null) {
    selectedInstance.value = instance;
  }

  async function fetchQueryResponseTime(instanceId: string, params?: { from?: string; to?: string }) {
    metricsLoading.value = true;
    try {
      queryResponseTimeMetrics.value = await perconaMonitoringApi.getQueryResponseTime(instanceId, params);
    } finally {
      metricsLoading.value = false;
    }
  }

  async function fetchPXCClusterStatus(instanceId: string, params?: { from?: string; to?: string }) {
    metricsLoading.value = true;
    try {
      pxcClusterMetrics.value = await perconaMonitoringApi.getPXCClusterStatus(instanceId, params);
    } finally {
      metricsLoading.value = false;
    }
  }

  async function fetchThreadPoolMetrics(instanceId: string, params?: { from?: string; to?: string }) {
    metricsLoading.value = true;
    try {
      threadPoolMetrics.value = await perconaMonitoringApi.getThreadPoolMetrics(instanceId, params);
    } finally {
      metricsLoading.value = false;
    }
  }

  async function fetchUserStats(
    instanceId: string,
    params?: { from?: string; to?: string; sortBy?: string; order?: string; page?: number; pageSize?: number },
  ) {
    metricsLoading.value = true;
    try {
      userStats.value = await perconaMonitoringApi.getUserStats(instanceId, params);
    } finally {
      metricsLoading.value = false;
    }
  }

  async function fetchXtraBackupMetrics(instanceId: string, params?: { from?: string; to?: string }) {
    metricsLoading.value = true;
    try {
      xtraBackupMetrics.value = await perconaMonitoringApi.getXtraBackupMetrics(instanceId, params);
    } finally {
      metricsLoading.value = false;
    }
  }

  async function fetchAuditMetrics(instanceId: string, params?: { from?: string; to?: string }) {
    metricsLoading.value = true;
    try {
      auditMetrics.value = await perconaMonitoringApi.getAuditMetrics(instanceId, params);
    } finally {
      metricsLoading.value = false;
    }
  }

  return {
    instances,
    selectedInstance,
    overviewStats,
    queryResponseTimeMetrics,
    pxcClusterMetrics,
    threadPoolMetrics,
    xtraBackupMetrics,
    auditMetrics,
    userStats,
    loading,
    metricsLoading,
    fetchInstances,
    fetchOverviewStats,
    selectInstance,
    fetchQueryResponseTime,
    fetchPXCClusterStatus,
    fetchThreadPoolMetrics,
    fetchUserStats,
    fetchXtraBackupMetrics,
    fetchAuditMetrics,
  };
});
