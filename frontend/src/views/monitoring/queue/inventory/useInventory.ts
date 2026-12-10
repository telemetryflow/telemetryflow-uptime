import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useRouter } from "vue-router";
import { useAppStore } from "@/store";
import {
  getQueueInventoryStats,
  listQueueInstances,
  type QueueInventoryItem,
  type QueueInventoryStats,
} from "@/api/queue-inventory";

const DETAIL_ROUTES: Record<string, string> = {
  kafka: "QueueKafkaDetail",
  "confluent-kafka": "QueueConfluentKafkaDetail",
  rabbitmq: "QueueRabbitmqDetail",
  "nats-core": "QueueNatsCoreDetail",
  "nats-jetstream": "QueueNatsJetstreamDetail",
  mqtt: "QueueMqttDetail",
  "pub-sub": "QueuePubSubDetail",
};

const DEGRADED_STATUSES = new Set(["degraded", "unreachable"]);

export function useInventory() {
  const router = useRouter();
  const appStore = useAppStore();

  const loading = ref(true);
  const instances = ref<QueueInventoryItem[]>([]);
  const stats = ref<QueueInventoryStats | null>(null);

  const search = ref("");
  const typeFilter = ref<string[]>([]);
  const statusFilter = ref<string[]>([]);

  let refreshTimer: ReturnType<typeof setInterval> | null = null;

  async function loadData(): Promise<void> {
    loading.value = true;
    try {
      const [listResult, statsResult] = await Promise.all([
        listQueueInstances({ pageSize: 500 }),
        getQueueInventoryStats(),
      ]);
      instances.value = listResult.instances;
      stats.value = statsResult;
    } catch {
      instances.value = [];
      stats.value = null;
    } finally {
      loading.value = false;
    }
  }

  const degradedInstances = computed(() =>
    instances.value.filter((i) => DEGRADED_STATUSES.has(i.status)),
  );

  const hasDegraded = computed(() => degradedInstances.value.length > 0);

  const filtered = computed(() =>
    instances.value.filter((i) => {
      const q = search.value.toLowerCase();
      if (q && !i.name.toLowerCase().includes(q) && !(i.host ?? "").toLowerCase().includes(q))
        return false;
      if (typeFilter.value.length && !typeFilter.value.includes(i.type)) return false;
      if (statusFilter.value.length && !statusFilter.value.includes(i.status)) return false;
      return true;
    }),
  );
  const typeOptions = computed(() =>
    [...new Set(instances.value.map((i) => i.type))].map((v) => ({
      label: v.charAt(0).toUpperCase() + v.slice(1),
      value: v,
    })),
  );
  const statusOptions = computed(() =>
    [...new Set(instances.value.map((i) => i.status))].map((v) => ({
      label: v.charAt(0).toUpperCase() + v.slice(1),
      value: v,
    })),
  );

  function goToDetail(row: QueueInventoryItem): void {
    const routeName = DETAIL_ROUTES[row.type] ?? DETAIL_ROUTES.kafka;
    router.push({ name: routeName, params: { id: row.id } });
  }

  function onAction(key: string, row: QueueInventoryItem): void {
    if (key === "view") goToDetail(row);
  }

  function stopTimer(): void {
    if (refreshTimer) {
      clearInterval(refreshTimer);
      refreshTimer = null;
    }
  }

  function startTimer(): void {
    stopTimer();
    const interval = appStore.refreshInterval;
    if (interval > 0) {
      refreshTimer = setInterval(() => {
        loadData();
      }, interval);
    }
  }

  watch(
    () => appStore.refreshInterval,
    () => startTimer(),
  );

  onMounted(() => {
    loadData();
    startTimer();
  });

  onUnmounted(() => {
    stopTimer();
  });

  return {
    loading,
    instances,
    stats,
    degradedInstances,
    hasDegraded,
    search,
    typeFilter,
    statusFilter,
    filtered,
    typeOptions,
    statusOptions,
    loadData,
    goToDetail,
    onAction,
  };
}
