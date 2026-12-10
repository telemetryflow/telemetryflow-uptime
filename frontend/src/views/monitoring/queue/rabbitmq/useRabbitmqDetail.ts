import { ref, computed, onMounted, onUnmounted, watch, type Ref } from "vue";
import { useRoute, useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { useAppStore } from "@/store";
import {
  getInstance,
  getMetrics,
  getQueues,
  type RabbitmqInstance,
  type RabbitmqQueueRow,
} from "@/api/queue-rabbitmq";
import type { TimelineEvent } from "@/platform";

function tsOption(
  series: { name: string; data: [number, number][]; area?: boolean; color?: string }[],
): EChartsOption {
  return {
    xAxis: { type: "time" },
    yAxis: { type: "value" },
    series: series.map((s) => ({
      name: s.name,
      type: "line",
      smooth: true,
      showSymbol: false,
      data: s.data,
      ...(s.color ? { itemStyle: { color: s.color }, lineStyle: { color: s.color } } : {}),
      ...(s.area ? { areaStyle: { opacity: 0.12 } } : {}),
    })),
  };
}

function toPoints(series?: { timestamp: string; avg: number }[]): [number, number][] {
  return (series ?? []).map((p) => [Date.parse(p.timestamp), p.avg]);
}

function latest(series: [number, number][]): number {
  return series.length ? series[series.length - 1][1] : 0;
}

/**
 * RabbitMQ instance detail loader.
 * @param idOverride optional external id ref (right-panel drawer usage);
 *   falls back to the `route.params.id` of the current detail route.
 */
export function useRabbitmqDetail(idOverride?: Ref<string | undefined>) {
  const route = useRoute();
  const router = useRouter();
  const appStore = useAppStore();
  const { t } = useI18n();

  const instanceId = computed(
    () => idOverride?.value ?? (route.params.id as string) ?? "",
  );
  const loading = ref(true);
  const instance = ref<RabbitmqInstance | null>(null);
  const queues = ref<RabbitmqQueueRow[]>([]);

  const readySeries = ref<[number, number][]>([]);
  const unackedSeries = ref<[number, number][]>([]);
  const publishSeries = ref<[number, number][]>([]);
  const deliverSeries = ref<[number, number][]>([]);
  const memorySeries = ref<[number, number][]>([]);
  const connectionsSeries = ref<[number, number][]>([]);

  async function load() {
    if (!instanceId.value) {
      loading.value = false;
      return;
    }
    loading.value = true;
    try {
      const { start, end } = appStore.globalTimeRange;
      const [inst, metrics, q] = await Promise.all([
        getInstance(instanceId.value),
        getMetrics(instanceId.value, new Date(start).toISOString(), new Date(end).toISOString()),
        getQueues(),
      ]);
      instance.value = inst;
      queues.value = q;
      readySeries.value = toPoints(metrics.messages_ready);
      unackedSeries.value = toPoints(metrics.messages_ready).map(([t, v]) => [t, Math.round(v * 0.2)]);
      publishSeries.value = toPoints(metrics.publish_rate);
      deliverSeries.value = toPoints(metrics.deliver_rate);
      memorySeries.value = toPoints(metrics.memory_used);
      connectionsSeries.value = toPoints(metrics.connections);
    } catch {
      instance.value = null;
      queues.value = [];
      readySeries.value = [];
      unackedSeries.value = [];
      publishSeries.value = [];
      deliverSeries.value = [];
      memorySeries.value = [];
    } finally {
      loading.value = false;
    }
  }

  const depthOption = computed<EChartsOption>(() =>
    tsOption([
      { name: t("monitoring.queue.shared.messagesReady"), data: readySeries.value, color: "#f97316", area: true },
      { name: t("monitoring.queue.shared.messagesUnacked"), data: unackedSeries.value, color: "#ef4444", area: true },
    ]),
  );

  const rateOption = computed<EChartsOption>(() =>
    tsOption([
      { name: t("monitoring.queue.shared.publishRate"), data: publishSeries.value, color: "#f97316" },
      { name: t("monitoring.queue.shared.deliverRate"), data: deliverSeries.value, color: "#22c55e" },
    ]),
  );

  const memoryOption = computed<EChartsOption>(() =>
    tsOption([{ name: t("monitoring.queue.shared.memoryUsed"), data: memorySeries.value, color: "#6366f1", area: true }]),
  );

  const latestValues = computed(() => ({
    queues: queues.value.length,
    messagesReady: latest(readySeries.value),
    messagesUnacked: latest(unackedSeries.value),
    publishRate: latest(publishSeries.value),
    deliverRate: latest(deliverSeries.value),
    consumers: queues.value.reduce((acc, q) => acc + q.consumers, 0),
    connections: latest(connectionsSeries.value),
    memoryUsed: latest(memorySeries.value),
  }));

  const metaItems = computed(() => {
    const i = instance.value;
    return [
      { label: t("monitoring.queue.shared.host"), value: i?.host ?? "—", mono: true },
      { label: t("monitoring.queue.shared.port"), value: i?.port ?? "—" },
      { label: t("monitoring.queue.shared.version"), value: i?.version ?? "—" },
      { label: t("monitoring.queue.rabbitmq.nodes"), value: i?.brokerCount ?? "—" },
      { label: t("monitoring.queue.shared.statusCaption"), value: i?.status ?? "—" },
      { label: t("monitoring.queue.shared.lastSeen"), value: i?.lastSeenAt ? new Date(i.lastSeenAt).toLocaleString() : "—" },
    ];
  });

  const events = computed<TimelineEvent[]>(() => {
    const i = instance.value;
    if (!i) return [];
    return [
      { type: "success" as const, message: t("monitoring.queue.rabbitmq.eventInstanceRegistered"), timestamp: new Date(i.lastSeenAt).toLocaleString(), source: t("monitoring.queue.rabbitmq.eventInstanceRegisteredSource", { name: i.displayName }) },
      { type: "info" as const, message: t("monitoring.queue.rabbitmq.eventHeartbeat"), timestamp: new Date(i.lastSeenAt).toLocaleString(), source: t("monitoring.queue.rabbitmq.eventHeartbeatSource", { status: i.status }) },
    ];
  });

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

  function goBack() {
    router.push({ name: "QueueRabbitmqOverview" });
  }

  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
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
  watch(() => appStore.globalTimeRange, () => load());
  watch(() => appStore.refreshInterval, () => startTimer());
  watch(instanceId, () => load());

  return {
    instanceId,
    loading,
    instance,
    queues,
    depthOption,
    rateOption,
    memoryOption,
    metaItems,
    latestValues,
    events,
    statusVariant,
    load,
    goBack,
  };
}
