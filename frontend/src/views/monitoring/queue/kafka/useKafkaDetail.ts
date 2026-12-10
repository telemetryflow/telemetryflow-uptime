import { ref, computed, onMounted, onUnmounted, watch, type Ref } from "vue";
import { h } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import { useAppStore } from "@/store";
import TfoTableActionMenu from "@/platform/components/tables/TfoTableActionMenu.vue";
import type { KeyValueItem } from "@/platform/components/data/TfoKeyValueGrid.vue";
import type { TimelineEvent } from "@/platform";
import {
  getInstance,
  getMetrics,
  getTopics,
  getInstanceEvents,
  type KafkaInstance,
  type KafkaTopicRow,
} from "@/api/queue-kafka";
import { tsOption } from "./useKafkaOverview";

function toPairs(series: { timestamp: string; avg: number }[] | undefined): [number, number][] {
  return (series ?? []).map((p) => [Date.parse(p.timestamp), p.avg]);
}

function latest(series: [number, number][]): number {
  return series.length ? series[series.length - 1][1] : 0;
}

export function statusVariant(s?: string): "success" | "warning" | "error" | "default" {
  return s === "healthy"
    ? "success"
    : s === "degraded"
      ? "warning"
      : s === "unreachable"
        ? "error"
        : "default";
}

/**
 * Kafka instance detail loader.
 * @param idOverride optional external id ref (right-panel drawer usage);
 *   falls back to the `route.params.id` of the current detail route.
 */
export function useKafkaDetail(idOverride?: Ref<string | undefined>) {
  const route = useRoute();
  const router = useRouter();
  const appStore = useAppStore();
  const { t } = useI18n();

  const instanceId = computed(
    () => idOverride?.value ?? (route.params.id as string) ?? "",
  );
  const loading = ref(true);
  const instance = ref<KafkaInstance | null>(null);
  const topics = ref<KafkaTopicRow[]>([]);
  const events = ref<TimelineEvent[]>([]);

  const throughputSeries = ref<[number, number][]>([]);
  const lagSeries = ref<[number, number][]>([]);
  const latencySeries = ref<[number, number][]>([]);
  const bytesInSeries = ref<[number, number][]>([]);
  const underReplicatedSeries = ref<[number, number][]>([]);

  const throughputOption = computed(() =>
    tsOption([{ name: t("monitoring.queue.shared.messagesInPerSec"), data: throughputSeries.value, area: true, color: "var(--primary)" }]),
  );
  const lagOption = computed(() =>
    tsOption([{ name: t("monitoring.queue.shared.consumerLag"), data: lagSeries.value, area: true, color: "var(--warning)" }]),
  );
  const latencyOption = computed(() =>
    tsOption([{ name: t("monitoring.queue.shared.requestLatency"), data: latencySeries.value, color: "var(--info)" }]),
  );

  const latestValues = computed(() => ({
    brokers: instance.value?.brokerCount ?? 0,
    topics: topics.value.length,
    partitions: topics.value.reduce((acc, tp) => acc + tp.partitions, 0),
    consumerLag: latest(lagSeries.value),
    messagesInPerSec: latest(throughputSeries.value),
    requestLatencyMs: latest(latencySeries.value),
    bytesInPerSec: latest(bytesInSeries.value),
    underReplicatedPartitions: latest(underReplicatedSeries.value),
  }));

  const metaItems = computed<KeyValueItem[]>(() => {
    const i = instance.value;
    return [
      { label: t("monitoring.queue.shared.host"), value: i?.host ?? "—", mono: true },
      { label: t("monitoring.queue.shared.port"), value: i?.port ?? "—", mono: true },
      { label: t("monitoring.queue.shared.version"), value: i?.version ?? "—", mono: true },
      { label: t("monitoring.queue.kafka.brokers"), value: i?.brokerCount ?? "—" },
      { label: t("monitoring.queue.shared.replicationFactor"), value: i?.replicationFactor ?? "—" },
      { label: t("monitoring.queue.shared.lastSeen"), value: i?.lastSeenAt ? new Date(i.lastSeenAt).toLocaleString() : "—" },
    ];
  });

  const topicColumns = computed<DataTableColumns<KafkaTopicRow>>(() => [
    { title: t("monitoring.queue.kafka.col.topic"), subtitle: t("monitoring.queue.shared.nameCaption"), key: "name", minWidth: 220 },
    { title: t("monitoring.queue.kafka.col.partitions"), subtitle: t("monitoring.queue.shared.countCaption"), key: "partitions", width: 110 },
    { title: t("monitoring.queue.kafka.col.rf"), subtitle: t("monitoring.queue.kafka.col.rfCaption"), key: "replicationFactor", width: 110 },
    { title: t("monitoring.queue.kafka.col.msgPerSec"), subtitle: t("monitoring.queue.shared.throughputCaption"), key: "messagesPerSec", width: 130 },
    { title: t("monitoring.queue.kafka.col.lag"), subtitle: t("monitoring.queue.kafka.col.lagCaption"), key: "consumerLag", width: 110 },
    {
      title: t("monitoring.queue.shared.action"),
      key: "actions",
      align: "center",
      width: 100,
      render: () =>
        h(TfoTableActionMenu, {
          actions: [{ key: "view", label: t("monitoring.queue.shared.view"), icon: "carbon:magnify" }],
          onAction: () => {},
        }),
    },
  ]);

  function goBack() {
    router.push({ name: "QueueKafkaOverview" });
  }

  async function loadAll() {
    if (!instanceId.value) {
      loading.value = false;
      return;
    }
    loading.value = true;
    try {
      const [inst, metrics, t, ev] = await Promise.all([
        getInstance(instanceId.value),
        getMetrics(instanceId.value),
        getTopics(),
        getInstanceEvents(instanceId.value),
      ]);
      instance.value = inst;
      topics.value = t;
      events.value = ev.map((e) => ({
        type: e.type,
        message: e.title,
        timestamp: e.time ?? "",
        source: e.description,
      }));
      throughputSeries.value = toPairs(metrics.messages_in_per_sec);
      lagSeries.value = toPairs(metrics.consumer_lag);
      latencySeries.value = toPairs(metrics.request_latency_ms);
      bytesInSeries.value = toPairs(metrics.bytes_in_per_sec);
      underReplicatedSeries.value = toPairs(metrics.under_replicated_partitions);
    } catch {
      instance.value = null;
      topics.value = [];
      events.value = [];
    } finally {
      loading.value = false;
    }
  }

  let refreshTimer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (refreshTimer) clearInterval(refreshTimer);
    if (appStore.refreshInterval > 0) {
      refreshTimer = setInterval(loadAll, appStore.refreshInterval);
    }
  }

  onMounted(() => {
    loadAll();
    startTimer();
  });
  onUnmounted(() => {
    if (refreshTimer) clearInterval(refreshTimer);
  });
  watch(() => appStore.globalTimeRange, () => loadAll());
  watch(() => appStore.refreshInterval, () => startTimer());
  watch(instanceId, () => loadAll());

  return {
    instanceId,
    loading,
    instance,
    topics,
    events,
    throughputOption,
    lagOption,
    latencyOption,
    metaItems,
    topicColumns,
    latestValues,
    goBack,
    loadAll,
  };
}
