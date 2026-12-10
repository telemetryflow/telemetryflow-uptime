import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useDbAwsDynamodbStore } from '@/store/db-monitoring-aws-dynamodb';
import { useDbGlobalTimeRange } from '@/composables/useDbGlobalTimeRange';

// ============================ Pure helpers (shared by tabs) ============================

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toString();
}

export function statusColor(
  s: string,
): 'success' | 'warning' | 'error' | 'default' {
  if (s === 'ACTIVE') return 'success';
  if (s === 'CREATING' || s === 'UPDATING') return 'warning';
  if (s === 'DELETING' || s === 'ARCHIVED') return 'error';
  return 'default';
}

export function alertStateColor(
  s: string,
): 'success' | 'warning' | 'error' | 'default' {
  if (s === 'OK') return 'success';
  if (s === 'FIRING') return 'error';
  if (s === 'RESOLVED') return 'default';
  return 'default';
}

export function severityColor(
  s: string,
): 'error' | 'warning' | 'info' | 'default' {
  if (s === 'critical') return 'error';
  if (s === 'warning') return 'warning';
  if (s === 'info') return 'info';
  return 'default';
}

// ============================ Composable ============================

export function useDynamodbDetail() {
  const route = useRoute();
  const router = useRouter();
  const store = useDbAwsDynamodbStore();
  const { onTimeRangeChange } = useDbGlobalTimeRange();

  const { selectedTable, capacityData, alerts, loading } = storeToRefs(store);

  const tableId = computed(() => route.params.id as string);
  const table = selectedTable;
  const activeTab = ref('overview');

  async function handleTabChange(tab: string) {
    const id = tableId.value;
    switch (tab) {
      case 'capacity':
        await store.fetchCapacity(id);
        break;
      case 'indexes':
        await store.fetchIndexMetrics(id);
        break;
      case 'alerts':
        await store.fetchAlerts(id);
        break;
    }
  }

  function goBack() {
    router.push({ name: 'DbAwsDynamodbInstances' });
  }

  onMounted(async () => {
    await store.fetchTableDetail(tableId.value);
  });

  watch(tableId, async (newId) => {
    if (newId) {
      activeTab.value = 'overview';
      await store.fetchTableDetail(newId);
    }
  });

  onTimeRangeChange(() => {
    if (tableId.value) handleTabChange(activeTab.value);
  });

  return {
    router,
    tableId,
    table,
    activeTab,
    loading,
    capacityData,
    alerts,
    handleTabChange,
    goBack,
    fetchCapacity: store.fetchCapacity,
  };
}
