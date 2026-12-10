import { ref, computed, onMounted, onUnmounted, watch, type Ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { useAppStore } from "@/store";
import type { KeyValueItem } from "@/platform/components/data/TfoKeyValueGrid.vue";
import type { TimelineEvent } from "@/platform";
import {
  getInstance,
  getMetrics,
  getSubjects,
  getEvents,
  type NatsCoreInstance,
  type NatsCoreSubjectRow,
  type NatsCoreEvent,
} from "@/api/queue-nats-core";
import { tsOption } from "./useNatsCoreOverview";

type MetricSeries = { timestamp: string; avg: number }[] | undefined;

function toXY(series: MetricSeries): [number, number][] {
  return (series ?? []).map((p) => [Date.parse(p.timestamp), p.avg]);
}

function latest(series: [number, number][]): number {
  return series.length ? series[series.length - 1][1] : 0;
}

function toTimelineEvents(events: NatsCoreEvent[]): TimelineEvent[] {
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

/**
 * NATS Core instance detail loader.
 * @param idOverride optional external id ref (right-panel drawer usage);
 *   falls back to the `route.params.id` of the current detail route.
 */
export function useNatsCoreDetail(idOverride?: Ref<string | undefined>) {
  const route = useRoute();
  const router = useRouter();
  const appStore = useAppStore();
  const { t } = useI18n();

  const instanceId = computed(
    () => idOverride?.value ?? (route.params.id as string) ?? "",
  );
  const loading = ref(true);
  const instance = ref<NatsCoreInstance | null>(null);
  const subjects = ref<NatsCoreSubjectRow[]>([]);
  const events = ref<TimelineEvent[]>([]);

  const connSeries = ref<[number, number][]>([]);
  const inSeries = ref<[number, number][]>([]);
  const outSeries = ref<[number, number][]>([]);
  const bytesSentSeries = ref<[number, number][]>([]);
  const bytesReceivedSeries = ref<[number, number][]>([]);
  const subsSeries = ref<[number, number][]>([]);
  const slowSeries = ref<[number, number][]>([]);

  const connectionsOption = computed<EChartsOption>(() =>
    tsOption([
      { name: t("monitoring.queue.shared.connections"), data: connSeries.value, area: true, color: "#6366f1" },
    ]),
  );
  const messagesOption = computed<EChartsOption>(() =>
    tsOption([
      { name: t("monitoring.queue.shared.messagesIn"), data: inSeries.value, color: "#3b82f6" },
      { name: t("monitoring.queue.shared.messagesOut"), data: outSeries.value, color: "#22c55e" },
    ]),
  );
  const bytesOption = computed<EChartsOption>(() =>
    tsOption([
      { name: t("monitoring.queue.natsCore.detail.bytesSent"), data: bytesSentSeries.value, color: "#f97316" },
      { name: t("monitoring.queue.natsCore.detail.bytesReceived"), data: bytesReceivedSeries.value, color: "#0ea5e9" },
    ]),
  );
  const subscriptionsOption = computed<EChartsOption>(() =>
    tsOption([
      { name: t("monitoring.queue.shared.subscriptions"), data: subsSeries.value, area: true, color: "#f59e0b" },
    ]),
  );
  const slowConsumersOption = computed<EChartsOption>(() =>
    tsOption([
      { name: t("monitoring.queue.shared.slowConsumers"), data: slowSeries.value, color: "#ef4444" },
    ]),
  );

  const latestValues = computed(() => ({
    connections: latest(connSeries.value),
    subscriptions: latest(subsSeries.value),
    messagesPerSec: latest(inSeries.value) + latest(outSeries.value),
    slowConsumers: latest(slowSeries.value),
    messagesInPerSec: latest(inSeries.value),
    messagesOutPerSec: latest(outSeries.value),
    servers: instance.value?.brokerCount ?? 0,
    bytesSent: latest(bytesSentSeries.value),
    bytesReceived: latest(bytesReceivedSeries.value),
  }));

  const metaItems = computed<KeyValueItem[]>(() => {
    const inst = instance.value;
    return [
      { label: t("monitoring.queue.shared.host"), value: inst?.host ?? "—", icon: "carbon:server-dns", mono: true },
      { label: t("monitoring.queue.shared.port"), value: inst?.port ?? "—", icon: "carbon:plug", mono: true },
      { label: t("monitoring.queue.shared.version"), value: inst?.version ?? "—", icon: "carbon:tag" },
      { label: t("monitoring.queue.shared.servers"), value: inst?.brokerCount ?? "—", icon: "carbon:bare-metal-server" },
      { label: t("monitoring.queue.natsCore.detail.idLabel"), value: inst?.id ?? instanceId.value, icon: "carbon:identification", mono: true },
      { label: t("monitoring.queue.shared.lastSeen"), value: inst?.lastSeenAt ? new Date(inst.lastSeenAt).toLocaleString() : "—", icon: "carbon:time" },
    ];
  });

  function reset(): void {
    instance.value = null;
    subjects.value = [];
    events.value = [];
    connSeries.value = [];
    inSeries.value = [];
    outSeries.value = [];
    bytesSentSeries.value = [];
    bytesReceivedSeries.value = [];
    subsSeries.value = [];
    slowSeries.value = [];
  }

  async function load(): Promise<void> {
    if (!instanceId.value) {
      loading.value = false;
      return;
    }
    loading.value = true;
    try {
      const { start, end } = appStore.globalTimeRange;
      const [inst, metrics, subs, evts] = await Promise.all([
        getInstance(instanceId.value),
        getMetrics(instanceId.value, new Date(start).toISOString(), new Date(end).toISOString()),
        getSubjects(),
        getEvents(instanceId.value),
      ]);
      instance.value = inst;
      subjects.value = subs;
      events.value = toTimelineEvents(evts);
      connSeries.value = toXY(metrics.connections);
      inSeries.value = toXY(metrics.in_msgs);
      outSeries.value = toXY(metrics.out_msgs);
      bytesSentSeries.value = toXY(metrics.bytes_sent);
      bytesReceivedSeries.value = toXY(metrics.bytes_received);
      subsSeries.value = toXY(metrics.subscriptions);
      slowSeries.value = toXY(metrics.slow_consumers);
    } catch {
      reset();
    } finally {
      loading.value = false;
    }
  }

  function goBack(): void {
    router.push({ name: "QueueNatsCoreOverview" });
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
    subjects,
    events,
    metaItems,
    connectionsOption,
    messagesOption,
    bytesOption,
    subscriptionsOption,
    slowConsumersOption,
    latestValues,
    statusVariant,
    load,
    goBack,
  };
}
