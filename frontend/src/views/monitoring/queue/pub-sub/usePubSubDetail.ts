import { ref, computed, onMounted, onUnmounted, watch, type Ref } from "vue";
import { h } from "vue";
import { NTag } from "naive-ui";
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
  getSubscriptions,
  getInstanceEvents,
  type PubSubInstance,
  type PubSubSubscriptionRow,
} from "@/api/queue-pubsub";
import { tsOption } from "./usePubSubOverview";

function toPairs(series: { timestamp: string; avg: number }[] | undefined): [number, number][] {
  return (series ?? []).map((p) => [Date.parse(p.timestamp), p.avg]);
}

function latest(series: [number, number][]): number {
  return series.length ? series[series.length - 1][1] : 0;
}

function statusTagType(status: string): "success" | "warning" | "error" | "default" {
  if (status === "active") return "success";
  if (status === "paused") return "warning";
  if (status === "error") return "error";
  return "default";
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
 * Pub/Sub instance detail loader.
 * @param idOverride optional external id ref (right-panel drawer usage);
 *   falls back to the `route.params.id` of the current detail route.
 */
export function usePubSubDetail(idOverride?: Ref<string | undefined>) {
  const route = useRoute();
  const router = useRouter();
  const appStore = useAppStore();
  const { t } = useI18n();

  const instanceId = computed(
    () => idOverride?.value ?? (route.params.id as string) ?? "",
  );
  const loading = ref(true);
  const instance = ref<PubSubInstance | null>(null);
  const subscriptions = ref<PubSubSubscriptionRow[]>([]);
  const events = ref<TimelineEvent[]>([]);

  const publishSeries = ref<[number, number][]>([]);
  const subscribeSeries = ref<[number, number][]>([]);
  const unackedSeries = ref<[number, number][]>([]);
  const latencySeries = ref<[number, number][]>([]);
  const avgSizeSeries = ref<[number, number][]>([]);

  const throughputOption = computed(() =>
    tsOption([
      { name: t("monitoring.queue.shared.publishRate"), data: publishSeries.value, area: true, color: "#0d9488" },
      { name: t("monitoring.queue.pubsub.subscribeRate"), data: subscribeSeries.value, color: "#22c55e" },
    ]),
  );
  const unackedOption = computed(() =>
    tsOption([{ name: t("monitoring.queue.shared.messagesUnacked"), data: unackedSeries.value, area: true, color: "#f59e0b" }]),
  );
  const latencyOption = computed(() =>
    tsOption([{ name: t("monitoring.queue.shared.requestLatency"), data: unackedSeries.value, color: "#3b82f6" }]),
  );

  const latestValues = computed(() => ({
    topics: new Set(subscriptions.value.map((s) => s.topic)).size,
    subscriptions: subscriptions.value.length,
    publishRate: latest(publishSeries.value),
    subscribeRate: latest(subscribeSeries.value),
    unackedMessages: latest(unackedSeries.value),
    deadLetterTopics: subscriptions.value.filter((s) => s.deadLetter).length,
    requestLatencyMs: latest(latencySeries.value),
    avgMessageSize: latest(avgSizeSeries.value),
  }));

  const metaItems = computed<KeyValueItem[]>(() => {
    const i = instance.value;
    return [
      { label: t("monitoring.queue.shared.host"), value: i?.host ?? "—", mono: true },
      { label: t("monitoring.queue.shared.port"), value: i?.port ?? "—", mono: true },
      { label: t("monitoring.queue.shared.version"), value: i?.version ?? "—", mono: true },
      { label: t("monitoring.queue.pubsub.region"), value: i?.region ?? "—" },
      { label: t("monitoring.queue.shared.statusCaption"), value: i?.status ?? "—" },
      { label: t("monitoring.queue.shared.lastSeen"), value: i?.lastSeenAt ? new Date(i.lastSeenAt).toLocaleString() : "—" },
    ];
  });

  const subscriptionColumns = computed<DataTableColumns<PubSubSubscriptionRow>>(() => [
    { title: t("monitoring.queue.pubsub.col.subscription"), subtitle: t("monitoring.queue.shared.nameCaption"), key: "subscription", minWidth: 280 },
    { title: t("monitoring.queue.kafka.col.topic"), subtitle: t("monitoring.queue.shared.nameCaption"), key: "topic", minWidth: 240 },
    { title: t("monitoring.queue.pubsub.col.ackRate"), subtitle: t("monitoring.queue.shared.throughputCaption"), key: "ackRate", width: 120 },
    { title: t("monitoring.queue.shared.colUnacked"), subtitle: t("monitoring.queue.shared.unacknowledgedCaption"), key: "unacked", width: 130 },
    { title: t("monitoring.queue.pubsub.col.oldestUnacked"), subtitle: t("monitoring.queue.pubsub.col.oldestUnackedCaption"), key: "oldestUnackedAt", width: 190, render: (row) => timeCell(row.oldestUnackedAt) },
    {
      title: t("monitoring.queue.shared.colState"),
      subtitle: t("monitoring.queue.shared.statusCaption"),
      key: "status",
      width: 120,
      render: (row) =>
        h(NTag, { type: statusTagType(row.status), size: "small", bordered: false }, { default: () => row.status }),
    },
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
    router.push({ name: "QueuePubSubOverview" });
  }

  async function loadAll() {
    if (!instanceId.value) {
      loading.value = false;
      return;
    }
    loading.value = true;
    try {
      const [inst, metrics, subs, ev] = await Promise.all([
        getInstance(instanceId.value),
        getMetrics(instanceId.value),
        getSubscriptions(),
        getInstanceEvents(instanceId.value),
      ]);
      instance.value = inst;
      subscriptions.value = subs;
      events.value = ev.map((e) => ({
        type: e.type,
        message: e.title,
        timestamp: e.time ?? "",
        source: e.description,
      }));
      publishSeries.value = toPairs(metrics.publish_rate);
      subscribeSeries.value = toPairs(metrics.subscribe_rate);
      unackedSeries.value = toPairs(metrics.unacked_messages);
      latencySeries.value = toPairs(metrics.request_latency_ms);
      avgSizeSeries.value = toPairs(metrics.avg_message_size);
    } catch {
      instance.value = null;
      subscriptions.value = [];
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
    subscriptions,
    events,
    throughputOption,
    unackedOption,
    latencyOption,
    metaItems,
    latestValues,
    subscriptionColumns,
    goBack,
    loadAll,
  };
}
