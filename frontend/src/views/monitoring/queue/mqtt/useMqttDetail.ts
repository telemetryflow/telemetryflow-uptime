import { ref, computed, onMounted, onUnmounted, watch, type Ref } from "vue";
import { h } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import type { DataTableColumns } from "naive-ui";
import { useAppStore } from "@/store";
import TfoTableActionMenu from "@/platform/components/tables/TfoTableActionMenu.vue";
import { timeCell } from "@/platform/components/tables/tableCells";
import type { KeyValueItem } from "@/platform/components/data/TfoKeyValueGrid.vue";
import type { TimelineEvent } from "@/platform";
import {
  getInstance,
  getMetrics,
  getTopics,
  getInstanceEvents,
  type MqttInstance,
  type MqttTopicRow,
} from "@/api/queue-mqtt";
import { tsOption } from "./useMqttOverview";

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
 * MQTT broker instance detail loader.
 * @param idOverride optional external id ref (right-panel drawer usage);
 *   falls back to the `route.params.id` of the current detail route.
 */
export function useMqttDetail(idOverride?: Ref<string | undefined>) {
  const route = useRoute();
  const router = useRouter();
  const appStore = useAppStore();
  const { t } = useI18n();

  const instanceId = computed(
    () => idOverride?.value ?? (route.params.id as string) ?? "",
  );
  const loading = ref(true);
  const instance = ref<MqttInstance | null>(null);
  const topics = ref<MqttTopicRow[]>([]);
  const events = ref<TimelineEvent[]>([]);

  const publishSeries = ref<[number, number][]>([]);
  const subscribeSeries = ref<[number, number][]>([]);
  const bytesInSeries = ref<[number, number][]>([]);
  const connectionsSeries = ref<[number, number][]>([]);
  const subscriptionsSeries = ref<[number, number][]>([]);
  const sessionsSeries = ref<[number, number][]>([]);
  const retainedSeries = ref<[number, number][]>([]);

  const throughputOption = computed(() =>
    tsOption([
      { name: t("monitoring.queue.mqtt.publishRate"), data: publishSeries.value, area: true, color: "var(--primary)" },
      { name: t("monitoring.queue.mqtt.subscribeRate"), data: subscribeSeries.value, color: "var(--success)" },
    ]),
  );
  const connectionsOption = computed(() =>
    tsOption([{ name: t("monitoring.queue.shared.connections"), data: connectionsSeries.value, area: true, color: "var(--info)" }]),
  );
  const bytesOption = computed(() =>
    tsOption([{ name: t("monitoring.queue.mqtt.bytesInRate"), data: bytesInSeries.value, color: "var(--warning)" }]),
  );

  const latestValues = computed(() => ({
    connections: latest(connectionsSeries.value),
    messagesPerSec: latest(publishSeries.value) + latest(subscribeSeries.value),
    subscriptions: latest(subscriptionsSeries.value),
    topics: topics.value.length,
    sessions: latest(sessionsSeries.value),
    retainedMessages: latest(retainedSeries.value),
    publishRate: latest(publishSeries.value),
    bytesInPerSec: latest(bytesInSeries.value),
  }));

  const metaItems = computed<KeyValueItem[]>(() => {
    const i = instance.value;
    return [
      { label: t("monitoring.queue.shared.host"), value: i?.host ?? "—", mono: true },
      { label: t("monitoring.queue.shared.port"), value: i?.port ?? "—", mono: true },
      { label: t("monitoring.queue.shared.version"), value: i?.version ?? "—", mono: true },
      { label: t("monitoring.queue.mqtt.brokerCount"), value: i?.brokerCount ?? "—" },
      { label: t("monitoring.queue.shared.statusCaption"), value: i?.status ?? "—" },
      { label: t("monitoring.queue.shared.lastSeen"), value: i?.lastSeenAt ? new Date(i.lastSeenAt).toLocaleString() : "—" },
    ];
  });

  const topicColumns = computed<DataTableColumns<MqttTopicRow>>(() => [
    { title: t("monitoring.queue.mqtt.col.topic"), subtitle: t("monitoring.queue.shared.nameCaption"), key: "topic", minWidth: 260 },
    { title: t("monitoring.queue.kafka.col.msgPerSec"), subtitle: t("monitoring.queue.shared.throughputCaption"), key: "messagesPerSec", width: 130 },
    { title: t("monitoring.queue.shared.colSubscribers"), subtitle: t("monitoring.queue.shared.activeCaption"), key: "subscribers", width: 130 },
    { title: t("monitoring.queue.mqtt.col.qos"), subtitle: t("monitoring.queue.mqtt.col.qosCaption"), key: "qos", width: 100 },
    { title: t("monitoring.queue.mqtt.col.lastPublished"), subtitle: t("monitoring.queue.shared.perSecondCaption"), key: "lastPublishedAt", width: 190, render: (row) => timeCell(row.lastPublishedAt) },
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
    router.push({ name: "QueueMqttOverview" });
  }

  async function loadAll() {
    if (!instanceId.value) {
      loading.value = false;
      return;
    }
    loading.value = true;
    try {
      const [inst, metrics, tp, ev] = await Promise.all([
        getInstance(instanceId.value),
        getMetrics(instanceId.value),
        getTopics(),
        getInstanceEvents(instanceId.value),
      ]);
      instance.value = inst;
      topics.value = tp;
      events.value = ev.map((e) => ({
        type: e.type,
        message: e.title,
        timestamp: e.time ?? "",
        source: e.description,
      }));
      publishSeries.value = toPairs(metrics.publish_rate);
      subscribeSeries.value = toPairs(metrics.subscribe_rate);
      bytesInSeries.value = toPairs(metrics.bytes_in_per_sec);
      connectionsSeries.value = toPairs(metrics.connections);
      subscriptionsSeries.value = toPairs(metrics.subscriptions);
      sessionsSeries.value = toPairs(metrics.sessions);
      retainedSeries.value = toPairs(metrics.retained_messages);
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
    connectionsOption,
    bytesOption,
    metaItems,
    latestValues,
    topicColumns,
    goBack,
    loadAll,
  };
}
