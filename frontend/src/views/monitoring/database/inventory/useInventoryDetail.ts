/**
 * useInventoryDetail — Composable owning ALL state/data logic for the
 * Database Inventory Detail page.
 *
 * Responsibilities:
 *  - Instance detail fetching (by route id)
 *  - Connection test / save, collection save, delete handlers
 *  - Tag + connection/collection form state synchronization
 *  - Monitoring-rules table column definition
 *  - Tab + edit-mode state
 *
 * The composable does NOT own navigation back to the list — the
 * orchestrator handles the back button. The Pinia dbInventoryStore
 * holds the selected instance.
 */
import { ref, computed, onMounted, h } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useMessage, useDialog, NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { useDbInventoryStore } from '@/store/db-monitoring-inventory';
import type { MonitoringRule } from '@/types/db-monitoring-inventory';
import type { TestResult } from '@/components/db-monitoring';

export interface InventoryTagEntry {
  key: string;
  value: string;
}

export function useInventoryDetail() {
  const route = useRoute();
  const router = useRouter();
  const message = useMessage();
  const dialog = useDialog();
  const store = useDbInventoryStore();
  const { t } = useI18n();

  // --- identity -----------------------------------------------------------
  const instanceId = computed(() => route.params.id as string);
  const instance = computed(() => store.selectedInstance);
  const isMariaDB = computed(() => instance.value?.type === 'mariadb');

  // --- tab + refresh state ------------------------------------------------
  const activeTab = ref('overview');
  const refreshKey = ref(0);

  // --- connection test state ----------------------------------------------
  const testing = ref(false);
  const testResult = ref<TestResult | null>(null);

  // --- connection form state ----------------------------------------------
  const editingConnection = ref(false);
  const savingConnection = ref(false);
  const connectionForm = ref<Record<string, unknown>>({});

  // --- collection form state ----------------------------------------------
  const editingCollection = ref(false);
  const savingCollection = ref(false);
  const collectionForm = ref<Record<string, unknown>>({
    collectionIntervalSeconds: 30,
    queryAnalyticsEnabled: false,
    schemaMonitoringEnabled: false,
    includeDatabases: [] as string[],
    excludeDatabases: [] as string[],
  });

  // --- tags ----------------------------------------------------------------
  const tags = ref<InventoryTagEntry[]>([]);

  // --- rules table columns -------------------------------------------------
  const ruleColumns = computed<DataTableColumns<MonitoringRule>>(() => [
    {
      title: t('monitoring.database.inventory.ruleMetric'),
      subtitle: t('monitoring.database.inventory.ruleMetricSub'),
      key: 'metricName',
      minWidth: 220,
    },
    {
      title: t('monitoring.database.inventory.ruleOp'),
      subtitle: t('monitoring.database.inventory.ruleOpSub'),
      key: 'operator',
      width: 110,
    },
    {
      title: t('monitoring.database.inventory.ruleThreshold'),
      subtitle: t('monitoring.database.inventory.ruleThresholdSub'),
      key: 'threshold',
      width: 110,
    },
    {
      title: t('monitoring.database.inventory.ruleDuration'),
      subtitle: t('monitoring.database.inventory.ruleDurationSub'),
      key: 'durationSeconds',
      width: 110,
      render: (row) => `${row.durationSeconds}s`,
    },
    {
      title: t('monitoring.database.inventory.ruleSeverity'),
      subtitle: t('monitoring.database.inventory.ruleSeveritySub'),
      key: 'severity',
      width: 120,
      render: (row) =>
        h(
          NTag,
          {
            type:
              row.severity === 'critical'
                ? 'error'
                : row.severity === 'warning'
                  ? 'warning'
                  : 'default',
            size: 'small',
          },
          () => row.severity,
        ),
    },
    {
      title: t('monitoring.database.shared.enabled'),
      subtitle: t('monitoring.database.inventory.ruleEnabledSub'),
      key: 'enabled',
      width: 120,
      render: (row) =>
        h(
          NTag,
          { type: row.enabled ? 'success' : 'default', size: 'small' },
          () => (row.enabled ? t('monitoring.database.shared.yes') : t('monitoring.database.shared.no')),
        ),
    },
  ]);

  // --- handlers ------------------------------------------------------------
  async function testConnection() {
    testing.value = true;
    testResult.value = null;
    try {
      const result = await store.testConnection(instanceId.value);
      testResult.value = {
        success: result.success,
        latencyMs: result.latencyMs,
        version: result.version,
        error: result.error,
      };
      if (result.success) {
        message.success(
          t('monitoring.database.inventory.connectedMsg', { ms: result.latencyMs, version: result.version }),
        );
      } else {
        message.error(result.error ?? t('monitoring.database.inventory.connectionFailed'));
      }
    } finally {
      testing.value = false;
    }
  }

  function deleteInstance() {
    dialog.warning({
      title: t('monitoring.database.inventory.deleteInstanceTitle'),
      content: t('monitoring.database.inventory.deleteInstanceContent'),
      positiveText: t('monitoring.database.shared.delete'),
      onPositiveClick: async () => {
        await store.deleteInstance(instanceId.value);
        router.push('/db-monitoring/inventory');
      },
    });
  }

  async function saveConnection() {
    if (!instance.value) return;
    savingConnection.value = true;
    try {
      await store.updateInstance(instanceId.value, {
        connection_config: connectionForm.value,
      } as any);
      message.success(t('monitoring.database.inventory.connectionSaved'));
      editingConnection.value = false;
      await store.loadInstanceDetail(instanceId.value);
    } catch (err: any) {
      message.error(err?.message ?? t('monitoring.database.inventory.connectionSaveFailed'));
    } finally {
      savingConnection.value = false;
    }
  }

  async function saveCollection() {
    if (!instance.value) return;
    savingCollection.value = true;
    try {
      await store.updateInstance(instanceId.value, {
        collection_config: collectionForm.value,
      } as any);
      message.success(t('monitoring.database.inventory.collectionSaved'));
      editingCollection.value = false;
      await store.loadInstanceDetail(instanceId.value);
    } catch (err: any) {
      message.error(err?.message ?? t('monitoring.database.inventory.collectionSaveFailed'));
    } finally {
      savingCollection.value = false;
    }
  }

  // --- lifecycle -----------------------------------------------------------
  onMounted(async () => {
    await store.loadInstanceDetail(instanceId.value);
    if (instance.value) {
      connectionForm.value = { ...instance.value.connectionConfig };
      const cc = instance.value.collectionConfig;
      if (cc) {
        collectionForm.value = {
          collectionIntervalSeconds: cc.collectionIntervalSeconds ?? 30,
          queryAnalyticsEnabled: cc.queryAnalyticsEnabled ?? false,
          schemaMonitoringEnabled: cc.schemaMonitoringEnabled ?? false,
          includeDatabases: cc.includeDatabases ?? [],
          excludeDatabases: cc.excludeDatabases ?? [],
        };
      }
      tags.value = (instance.value.tags ?? []).map((t) => ({
        key: t.key,
        value: t.value,
      }));
    }
  });

  return {
    route,
    router,
    store,
    instanceId,
    instance,
    isMariaDB,
    activeTab,
    refreshKey,
    testing,
    testResult,
    editingConnection,
    savingConnection,
    connectionForm,
    editingCollection,
    savingCollection,
    collectionForm,
    tags,
    ruleColumns,
    testConnection,
    deleteInstance,
    saveConnection,
    saveCollection,
  };
}
