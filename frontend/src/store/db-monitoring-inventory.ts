import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { dbMonitoringInventoryApi } from '@/api/db-monitoring-inventory';
import type {
  DatabaseInstance,
  DatabaseInstanceDetail,
  FleetStats,
  FleetStatsByType,
  FleetStatsByProvider,
  FleetStatsByStatus,
  MonitoringRule,
  TestConnectionResult,
  BulkOperationResult,
  DatabaseTypeMetadata,
  RegisterInstancePayload,
  UpdateInstancePayload,
  ListInstancesQuery,
  BulkOperationPayload,
  InstanceListResult,
} from '@/types/db-monitoring-inventory';

export const useDbInventoryStore = defineStore('db-inventory', () => {
  const instances = ref<DatabaseInstance[]>([]);
  const selectedInstanceId = ref<string>('');
  const selectedInstance = ref<DatabaseInstanceDetail | null>(null);
  const fleetStats = ref<FleetStats | null>(null);
  const statsByType = ref<FleetStatsByType>({});
  const statsByProvider = ref<FleetStatsByProvider>({});
  const statsByStatus = ref<FleetStatsByStatus>({});
  const supportedTypes = ref<DatabaseTypeMetadata[]>([]);
  const supportedProviders = ref<string[]>([]);
  const rules = ref<MonitoringRule[]>([]);
  const connectionTestResult = ref<TestConnectionResult | null>(null);
  const bulkResult = ref<BulkOperationResult | null>(null);
  const total = ref(0);
  const currentPage = ref(1);
  const totalPages = ref(1);

  const loadingInstances = ref(false);
  const loadingDetail = ref(false);
  const loadingStats = ref(false);
  const loadingTypes = ref(false);
  const testingConnection = ref(false);
  const submitting = ref(false);
  const error = ref<string | null>(null);

  const wizardStep = ref(1);
  const wizardType = ref<string>('');
  const wizardConnectionConfig = ref<Record<string, unknown>>({});
  const wizardCollectionConfig = ref<Record<string, unknown>>({});
  const wizardTags = ref<Array<{ key: string; value: string }>>([]);

  const onlineCount = computed(() => fleetStats.value?.online ?? 0);
  const offlineCount = computed(() => fleetStats.value?.offline ?? 0);
  const degradedCount = computed(() => fleetStats.value?.degraded ?? 0);

  const instancesByType = computed(() => {
    const map: Record<string, DatabaseInstance[]> = {};
    for (const inst of instances.value) {
      if (!map[inst.type]) map[inst.type] = [];
      map[inst.type].push(inst);
    }
    return map;
  });

  const instancesByProvider = computed(() => {
    const map: Record<string, DatabaseInstance[]> = {};
    for (const inst of instances.value) {
      if (!map[inst.provider]) map[inst.provider] = [];
      map[inst.provider].push(inst);
    }
    return map;
  });

  const searchResults = computed(() => (term: string) => {
    if (!term) return instances.value;
    const lower = term.toLowerCase();
    return instances.value.filter(
      (i) => i.name.toLowerCase().includes(lower) || i.host.toLowerCase().includes(lower),
    );
  });

  async function loadInstances(params?: ListInstancesQuery): Promise<InstanceListResult> {
    loadingInstances.value = true;
    error.value = null;
    try {
      const result = await dbMonitoringInventoryApi.listInstances(params);
      instances.value = result.instances;
      total.value = result.total;
      currentPage.value = result.page;
      totalPages.value = result.totalPages;
      return result;
    } catch (e: any) {
      error.value = e.message ?? 'Failed to load instances';
      return { instances: [], total: 0, page: 1, limit: 20, totalPages: 1 };
    } finally {
      loadingInstances.value = false;
    }
  }

  async function loadInstanceDetail(id: string): Promise<DatabaseInstanceDetail> {
    loadingDetail.value = true;
    try {
      const detail = await dbMonitoringInventoryApi.getInstance(id);
      selectedInstance.value = detail;
      return detail;
    } finally {
      loadingDetail.value = false;
    }
  }

  async function registerInstance(payload: RegisterInstancePayload): Promise<{ id: string }> {
    submitting.value = true;
    try {
      return await dbMonitoringInventoryApi.registerInstance(payload);
    } finally {
      submitting.value = false;
    }
  }

  async function updateInstance(id: string, payload: UpdateInstancePayload): Promise<void> {
    submitting.value = true;
    try {
      await dbMonitoringInventoryApi.updateInstance(id, payload);
      if (selectedInstance.value?.id === id) {
        await loadInstanceDetail(id);
      }
    } finally {
      submitting.value = false;
    }
  }

  async function deleteInstance(id: string): Promise<void> {
    await dbMonitoringInventoryApi.deleteInstance(id);
    instances.value = instances.value.filter((i) => i.id !== id);
    if (selectedInstance.value?.id === id) selectedInstance.value = null;
  }

  async function testConnection(id: string): Promise<TestConnectionResult> {
    testingConnection.value = true;
    try {
      const result = await dbMonitoringInventoryApi.testConnection(id);
      connectionTestResult.value = result;
      return result;
    } finally {
      testingConnection.value = false;
    }
  }

  async function testConnectionAdHoc(type: string, cfg: Record<string, unknown>): Promise<TestConnectionResult> {
    testingConnection.value = true;
    try {
      const result = await dbMonitoringInventoryApi.testConnectionAdHoc(type, cfg);
      connectionTestResult.value = result;
      return result;
    } finally {
      testingConnection.value = false;
    }
  }

  async function updateStatus(id: string, status: string, maintenanceUntil?: string): Promise<void> {
    await dbMonitoringInventoryApi.updateStatus(id, status, maintenanceUntil);
    const inst = instances.value.find((i) => i.id === id);
    if (inst) inst.status = status as any;
    if (selectedInstance.value?.id === id) selectedInstance.value.status = status as any;
  }

  async function manageTags(id: string, action: 'replace' | 'merge' | 'delete_key', tags?: Array<{ key: string; value: string }>, key?: string): Promise<void> {
    if (action === 'replace' && tags) await dbMonitoringInventoryApi.replaceTags(id, tags);
    else if (action === 'merge' && tags) await dbMonitoringInventoryApi.mergeTags(id, tags);
    else if (action === 'delete_key' && key) await dbMonitoringInventoryApi.deleteTag(id, key);
  }

  async function createRule(instanceId: string, rule: Partial<MonitoringRule>): Promise<{ id: string }> {
    return dbMonitoringInventoryApi.createRule(instanceId, rule);
  }

  async function bulkOperate(payload: BulkOperationPayload): Promise<BulkOperationResult> {
    const result = await dbMonitoringInventoryApi.bulkOperate(payload);
    bulkResult.value = result;
    return result;
  }

  async function loadStats(): Promise<void> {
    loadingStats.value = true;
    try {
      const [stats, byType, byProvider, byStatus] = await Promise.all([
        dbMonitoringInventoryApi.getStats(),
        dbMonitoringInventoryApi.getStatsByType(),
        dbMonitoringInventoryApi.getStatsByProvider(),
        dbMonitoringInventoryApi.getStatsByStatus(),
      ]);
      fleetStats.value = stats;
      statsByType.value = byType;
      statsByProvider.value = byProvider;
      statsByStatus.value = byStatus;
    } finally {
      loadingStats.value = false;
    }
  }

  async function loadTypes(): Promise<void> {
    loadingTypes.value = true;
    try {
      const [types, providers] = await Promise.all([
        dbMonitoringInventoryApi.getTypes(),
        dbMonitoringInventoryApi.getProviders(),
      ]);
      supportedTypes.value = types;
      supportedProviders.value = providers;
    } finally {
      loadingTypes.value = false;
    }
  }

  function resetWizard() {
    wizardStep.value = 1;
    wizardType.value = '';
    wizardConnectionConfig.value = {};
    wizardCollectionConfig.value = {};
    wizardTags.value = [];
    connectionTestResult.value = null;
  }

  function $reset() {
    instances.value = [];
    selectedInstance.value = null;
    fleetStats.value = null;
    statsByType.value = {};
    statsByProvider.value = {};
    statsByStatus.value = {};
    supportedTypes.value = [];
    supportedProviders.value = [];
    rules.value = [];
    connectionTestResult.value = null;
    bulkResult.value = null;
    total.value = 0;
    currentPage.value = 1;
    totalPages.value = 1;
    loadingInstances.value = false;
    loadingDetail.value = false;
    loadingStats.value = false;
    loadingTypes.value = false;
    testingConnection.value = false;
    submitting.value = false;
    error.value = null;
    resetWizard();
  }

  return {
    $reset,
    instances, selectedInstanceId, selectedInstance, fleetStats, statsByType, statsByProvider, statsByStatus,
    supportedTypes, supportedProviders, rules, connectionTestResult, bulkResult,
    total, currentPage, totalPages,
    loadingInstances, loadingDetail, loadingStats, loadingTypes, testingConnection, submitting,
    error,
    wizardStep, wizardType, wizardConnectionConfig, wizardCollectionConfig, wizardTags,
    onlineCount, offlineCount, degradedCount, instancesByType, instancesByProvider, searchResults,
    loadInstances, loadInstanceDetail, registerInstance, updateInstance, deleteInstance,
    testConnection, testConnectionAdHoc, updateStatus, manageTags, createRule, bulkOperate,
    loadStats, loadTypes, resetWizard,
  };
});
