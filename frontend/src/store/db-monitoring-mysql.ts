import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { dbMonitoringMysqlApi } from '@/api/db-monitoring-mysql';
import type { DatabaseInstance, QueryDigest, MonitoringRule, InstanceStats } from '@/types/db-monitoring-mysql';

export const useDbMysqlStore = defineStore('db-mysql', () => {
  const instances = ref<DatabaseInstance[]>([]);
  const selectedInstance = ref<DatabaseInstance | null>(null);
  const queryDigests = ref<QueryDigest[]>([]);
  const rules = ref<MonitoringRule[]>([]);
  const stats = ref<InstanceStats | null>(null);
  const loading = ref(false);
  const loadingDigests = ref(false);
  const error = ref<string | null>(null);

  const onlineCount = computed(() => instances.value.filter((i) => i.status === 'online').length);
  const degradedCount = computed(() => instances.value.filter((i) => i.status === 'degraded').length);
  const offlineCount = computed(() => instances.value.filter((i) => i.status === 'offline').length);

  async function loadInstances(params?: Record<string, any>) {
    loading.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringMysqlApi.listInstances(params);
      instances.value = result.instances;
      return result;
    } catch (e: any) {
      error.value = e.message;
    } finally {
      loading.value = false;
    }
  }

  async function loadInstance(id: string) {
    loading.value = true;
    try {
      selectedInstance.value = await dbMonitoringMysqlApi.getInstance(id);
    } finally {
      loading.value = false;
    }
  }

  async function loadQueryDigests(instanceId: string, params?: Record<string, any>) {
    loadingDigests.value = true;
    try {
      const result = await dbMonitoringMysqlApi.listQueryDigests(instanceId, params);
      queryDigests.value = result.rows;
      return result;
    } finally {
      loadingDigests.value = false;
    }
  }

  async function loadRules(params?: Record<string, any>) {
    rules.value = await dbMonitoringMysqlApi.listRules(params);
  }

  async function loadStats() {
    stats.value = await dbMonitoringMysqlApi.getStats();
  }

  return {
    instances, selectedInstance, queryDigests, rules, stats,
    loading, loadingDigests, error,
    onlineCount, degradedCount, offlineCount,
    loadInstances, loadInstance, loadQueryDigests, loadRules, loadStats,
  };
});
