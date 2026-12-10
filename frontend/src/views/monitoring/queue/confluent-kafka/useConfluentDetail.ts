import { ref, computed, onMounted, onUnmounted, watch, type Ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { useAppStore } from "@/store";
import type { KeyValueItem } from "@/platform/components/data/TfoKeyValueGrid.vue";
import {
  getInstance,
  getMetrics,
  getTopics,
  buildInstanceEvents,
  type ConfluentKafkaInstance,
  type ConfluentTopicRow,
} from "@/api/queue-confluent-kafka";
import { tsOption } from "./useConfluentOverview";

function toSeries(rows?: Array<{ timestamp: string; avg: number }>): [number, number][] {
  return (rows ?? []).map((r) => [Date.parse(r.timestamp), r.avg]);
}

function latest(series: [number, number][]): number {
  return series.length ? series[series.length - 1][1] : 0;
}

/**
 * Confluent Kafka instance detail loader.
 * @param idOverride optional external id ref (right-panel drawer usage);
 *   falls back to the `route.params.id` of the current detail route.
 */
export function useConfluentDetail(idOverride?: Ref<string | undefined>) {
  const route = useRoute();
  const router = useRouter();
  const appStore = useAppStore();
  const { t } = useI18n();

  const instanceId = computed(
    () => idOverride?.value ?? (route.params.id as string) ?? "",
  );
  const loading = ref(true);
  const instance = ref<ConfluentKafkaInstance | null>(null);
  const topics = ref<ConfluentTopicRow[]>([]);
  const messagesSeries = ref<[number, number][]>([]);
  const lagSeries = ref<[number, number][]>([]);
  const latencySeries = ref<[number, number][]>([]);
  const messagesOutSeries = ref<[number, number][]>([]);
  const connectorsSeries = ref<[number, number][]>([]);

  const statusVariant = computed<"success" | "warning" | "error" | "default">(() => {
    switch (instance.value?.status) {
      case "healthy":
        return "success";
      case "degraded":
        return "warning";
      case "unreachable":
        return "error";
      default:
        return "default";
    }
  });

  const metaItems = computed<KeyValueItem[]>(() => {
    const i = instance.value;
    return [
      { label: t("monitoring.queue.shared.host"), value: i?.host ?? "—", icon: "carbon:server", mono: true },
      { label: t("monitoring.queue.shared.port"), value: i?.port ?? "—", icon: "carbon:plug", mono: true },
      { label: t("monitoring.queue.shared.version"), value: i?.version ?? "—", icon: "carbon:tag", mono: true },
      { label: t("monitoring.queue.kafka.brokers"), value: i?.brokerCount ?? "—", icon: "carbon:bare-metal-server" },
      { label: t("monitoring.queue.shared.replicationFactor"), value: i?.replicationFactor ?? "—", icon: "carbon:copy" },
      {
        label: t("monitoring.queue.shared.lastSeen"),
        value: i?.lastSeenAt ? new Date(i.lastSeenAt).toLocaleString() : "—",
        icon: "carbon:time",
      },
    ];
  });

  const throughputOption = computed<EChartsOption>(() =>
    tsOption([{ name: t("monitoring.queue.shared.messagesInPerSec"), data: messagesSeries.value, area: true, color: "#3b82f6" }]),
  );
  const lagOption = computed<EChartsOption>(() =>
    tsOption([{ name: t("monitoring.queue.shared.consumerLag"), data: lagSeries.value, area: true, color: "#f59e0b" }]),
  );
  const latencyOption = computed<EChartsOption>(() =>
    tsOption([{ name: t("monitoring.queue.shared.requestLatency"), data: latencySeries.value, color: "#8b5cf6" }]),
  );

  const latestValues = computed(() => ({
    brokers: instance.value?.brokerCount ?? 0,
    topics: topics.value.length,
    partitions: topics.value.reduce((acc, tp) => acc + tp.partitions, 0),
    consumerLag: latest(lagSeries.value),
    messagesInPerSec: latest(messagesSeries.value),
    requestLatencyMs: latest(latencySeries.value),
    messagesOutPerSec: latest(messagesOutSeries.value),
    connectConnectors: latest(connectorsSeries.value),
  }));

  const events = computed(() => buildInstanceEvents(instance.value));

  async function load() {
    if (!instanceId.value) {
      loading.value = false;
      return;
    }
    loading.value = true;
    try {
      const { start, end } = appStore.globalTimeRange;
      const [inst, metrics, t] = await Promise.all([
        getInstance(instanceId.value),
        getMetrics(instanceId.value, new Date(start).toISOString(), new Date(end).toISOString()),
        getTopics(),
      ]);
      instance.value = inst;
      topics.value = t;
      messagesSeries.value = toSeries(metrics.messages_in_per_sec);
      lagSeries.value = toSeries(metrics.consumer_lag);
      latencySeries.value = toSeries(metrics.request_latency_ms);
      messagesOutSeries.value = toSeries(metrics.messages_out_per_sec);
      connectorsSeries.value = toSeries(metrics.connect_connector_count);
    } catch {
      instance.value = null;
      topics.value = [];
      messagesSeries.value = [];
      lagSeries.value = [];
      latencySeries.value = [];
    } finally {
      loading.value = false;
    }
  }

  function goBack() {
    router.push({ name: "QueueConfluentKafkaOverview" });
  }

  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) timer = setInterval(load, appStore.refreshInterval);
  }

  onMounted(() => {
    load();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });
  watch(() => appStore.globalTimeRange, load);
  watch(() => appStore.refreshInterval, startTimer);
  watch(instanceId, load);

  return {
    instanceId,
    loading,
    instance,
    topics,
    statusVariant,
    metaItems,
    throughputOption,
    lagOption,
    latencyOption,
    latestValues,
    events,
    load,
    goBack,
  };
}
