import { ref, computed, onMounted, onUnmounted, watch, type Ref } from "vue";
import { h } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import type { DataTableColumns } from "naive-ui";
import { useAppStore } from "@/store";
import TfoTableActionMenu from "@/platform/components/tables/TfoTableActionMenu.vue";
import TfoTableHeaderCell from "@/platform/components/tables/TfoTableHeaderCell.vue";
import type { KeyValueItem } from "@/platform/components/data/TfoKeyValueGrid.vue";
import type { TimelineEvent } from "@/platform";
import {
  getInstance,
  getMetrics,
  getStreams,
  getConsumers,
  getEvents,
  type NatsJetStreamInstance,
  type JetStreamStreamRow,
  type JetStreamConsumerRow,
  type JetStreamEvent,
} from "@/api/queue-nats-jetstream";
import { tsOption } from "./useJetstreamOverview";

type MetricSeries = { timestamp: string; avg: number }[] | undefined;

function toXY(series: MetricSeries): [number, number][] {
  return (series ?? []).map((p) => [Date.parse(p.timestamp), p.avg]);
}

function latest(series: [number, number][]): number {
  return series.length ? series[series.length - 1][1] : 0;
}

function toTimelineEvents(events: JetStreamEvent[]): TimelineEvent[] {
  return events.map((e) => ({
    type: e.type,
    message: e.title,
    timestamp: e.time ?? "",
    source: e.description,
  }));
}

export function statusVariant(
  s?: string,
): "success" | "warning" | "error" | "default" {
  if (s === "healthy") return "success";
  if (s === "degraded") return "warning";
  if (s === "unreachable") return "error";
  return "default";
}

const fmt = (n: number) => n.toLocaleString();
const fmtBytes = (n: number) => {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)} GB`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)} MB`;
  return `${(n / 1e3).toFixed(0)} KB`;
};

/**
 * NATS JetStream instance detail loader.
 * @param idOverride optional external id ref (right-panel drawer usage);
 *   falls back to the `route.params.id` of the current detail route.
 */
export function useNatsJetstreamDetail(idOverride?: Ref<string | undefined>) {
  const route = useRoute();
  const router = useRouter();
  const appStore = useAppStore();
  const { t } = useI18n();

  const instanceId = computed(
    () => idOverride?.value ?? (route.params.id as string) ?? "",
  );
  const loading = ref(true);
  const instance = ref<NatsJetStreamInstance | null>(null);
  const streams = ref<JetStreamStreamRow[]>([]);
  const consumers = ref<JetStreamConsumerRow[]>([]);
  const events = ref<TimelineEvent[]>([]);

  const messagesSeries = ref<[number, number][]>([]);
  const bytesSeries = ref<[number, number][]>([]);
  const pendingSeries = ref<[number, number][]>([]);
  const ackSeries = ref<[number, number][]>([]);
  const apiSeries = ref<[number, number][]>([]);
  const streamsSeries = ref<[number, number][]>([]);
  const consumersSeries = ref<[number, number][]>([]);

  const messagesOption = computed<EChartsOption>(() =>
    tsOption([
      { name: t("monitoring.queue.jetstream.messagesStored"), data: messagesSeries.value, area: true, color: "#6366f1" },
    ]),
  );
  const bytesOption = computed<EChartsOption>(() =>
    tsOption([
      { name: t("monitoring.queue.jetstream.bytesStored"), data: bytesSeries.value, area: true, color: "#8b5cf6" },
    ]),
  );
  const pendingOption = computed<EChartsOption>(() =>
    tsOption([
      { name: t("monitoring.queue.jetstream.pendingMessages"), data: pendingSeries.value, color: "#f59e0b" },
    ]),
  );
  const ackOption = computed<EChartsOption>(() =>
    tsOption([
      { name: t("monitoring.queue.jetstream.ackPerSec"), data: ackSeries.value, color: "#22c55e" },
    ]),
  );
  const streamsOption = computed<EChartsOption>(() =>
    tsOption([
      { name: t("monitoring.queue.jetstream.activeStreams"), data: streamsSeries.value, color: "#0ea5e9" },
    ]),
  );

  const latestValues = computed(() => ({
    streams: latest(streamsSeries.value),
    consumers: latest(consumersSeries.value),
    messages: latest(messagesSeries.value),
    storageBytes: latest(bytesSeries.value),
    pendingMessages: latest(pendingSeries.value),
    apiRate: latest(apiSeries.value),
    ackRate: latest(ackSeries.value),
    servers: instance.value?.brokerCount ?? 0,
  }));

  const metaItems = computed<KeyValueItem[]>(() => {
    const inst = instance.value;
    return [
      { label: t("monitoring.queue.shared.host"), value: inst?.host ?? "—", icon: "carbon:server-dns", mono: true },
      { label: t("monitoring.queue.shared.port"), value: inst?.port ?? "—", icon: "carbon:plug", mono: true },
      { label: t("monitoring.queue.shared.version"), value: inst?.version ?? "—", icon: "carbon:tag" },
      { label: t("monitoring.queue.shared.servers"), value: inst?.brokerCount ?? "—", icon: "carbon:bare-metal-server" },
      { label: t("monitoring.queue.shared.replicationFactor"), value: inst?.replicationFactor ?? "—", icon: "carbon:copy" },
      { label: t("monitoring.queue.shared.lastSeen"), value: inst?.lastSeenAt ? new Date(inst.lastSeenAt).toLocaleString() : "—", icon: "carbon:time" },
    ];
  });

  const streamColumns = computed<DataTableColumns<JetStreamStreamRow>>(() => [
    { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colStream"), caption: t("monitoring.queue.shared.nameCaption") }), key: "name", minWidth: 200 },
    { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colSubjects"), caption: t("monitoring.queue.shared.boundSubjectsCaption") }), key: "subjects", width: 130 },
    { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colMessages"), caption: t("monitoring.queue.shared.storedCaption") }), key: "messages", width: 130, render: (r) => fmt(r.messages) },
    { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.size"), caption: t("monitoring.queue.shared.onDiskCaption") }), key: "bytes", width: 120, render: (r) => fmtBytes(r.bytes) },
    { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colConsumers"), caption: t("monitoring.queue.shared.attachedCaption") }), key: "consumers", width: 130 },
    { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colStorage"), caption: t("monitoring.queue.shared.backendCaption") }), key: "storage", width: 120 },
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

  const consumerColumns = computed<DataTableColumns<JetStreamConsumerRow>>(() => [
    { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colConsumer"), caption: t("monitoring.queue.shared.nameCaption") }), key: "name", minWidth: 200 },
    { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colStream"), caption: t("monitoring.queue.shared.sourceCaption") }), key: "stream", width: 130 },
    { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colPending"), caption: t("monitoring.queue.shared.unprocessedCaption") }), key: "pending", width: 120, render: (r) => fmt(r.pending) },
    { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colAckPending"), caption: t("monitoring.queue.shared.awaitingAckCaption") }), key: "ackPending", width: 140, render: (r) => fmt(r.ackPending) },
    { title: () => h(TfoTableHeaderCell, { label: t("monitoring.queue.shared.colDelivered"), caption: t("monitoring.queue.shared.totalCaption") }), key: "delivered", width: 130, render: (r) => fmt(r.delivered) },
  ]);

  function reset(): void {
    instance.value = null;
    streams.value = [];
    consumers.value = [];
    events.value = [];
    messagesSeries.value = [];
    bytesSeries.value = [];
    pendingSeries.value = [];
    ackSeries.value = [];
    apiSeries.value = [];
    streamsSeries.value = [];
    consumersSeries.value = [];
  }

  async function load(): Promise<void> {
    if (!instanceId.value) {
      loading.value = false;
      return;
    }
    loading.value = true;
    try {
      const { start, end } = appStore.globalTimeRange;
      const [inst, metrics, str, con, evts] = await Promise.all([
        getInstance(instanceId.value),
        getMetrics(instanceId.value, new Date(start).toISOString(), new Date(end).toISOString()),
        getStreams(instanceId.value),
        getConsumers(instanceId.value),
        getEvents(instanceId.value),
      ]);
      instance.value = inst;
      streams.value = str;
      consumers.value = con;
      events.value = toTimelineEvents(evts);
      messagesSeries.value = toXY(metrics.messages);
      bytesSeries.value = toXY(metrics.bytes);
      pendingSeries.value = toXY(metrics.pending_messages);
      ackSeries.value = toXY(metrics.consumer_ack);
      apiSeries.value = toXY(metrics.api_total);
      streamsSeries.value = toXY(metrics.streams);
      consumersSeries.value = toXY(metrics.consumers);
    } catch {
      reset();
    } finally {
      loading.value = false;
    }
  }

  function goBack(): void {
    router.push({ name: "QueueNatsJetstreamOverview" });
  }

  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer(): void {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(load, appStore.refreshInterval);
    }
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
    streams,
    consumers,
    events,
    metaItems,
    messagesOption,
    bytesOption,
    pendingOption,
    ackOption,
    streamsOption,
    streamColumns,
    consumerColumns,
    latestValues,
    statusVariant,
    load,
    goBack,
  };
}
