import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { useAppStore } from "@/store";
import {
  getClusterSummary,
  getStreams,
  getConsumers,
  getMetrics,
  listInstances,
  type JetStreamClusterSummary,
  type JetStreamStreamRow,
  type JetStreamConsumerRow,
  type NatsJetStreamInstance,
} from "@/api/queue-nats-jetstream";

export interface SeriesInput {
  name: string;
  data: [number, number][];
  area?: boolean;
  color?: string;
}

export function tsOption(series: SeriesInput[], unit = ""): EChartsOption {
  // Do NOT set `grid` or `legend` here — TfoChart injects the standard TFO
  // bottom stack (grid.bottom:58 → xAxis → dataZoom slider bottom:34 h:18 →
  // legend bottom:6) via its mergedOption. Overriding either key re-stacks
  // the slider/legend and breaks the "zoom-slider + legend below the x-axis"
  // layout.
  return {
    xAxis: { type: "time" },
    yAxis: { type: "value" },
    tooltip: { trigger: "axis" },
    series: series.map((s) => ({
      name: s.name,
      type: "line",
      smooth: true,
      showSymbol: false,
      data: s.data,
      ...(unit ? { unit } : {}),
      ...(s.color ? { itemStyle: { color: s.color }, lineStyle: { color: s.color } } : {}),
      ...(s.area ? { areaStyle: { opacity: 0.12 } } : {}),
    })),
  };
}

type MetricSeries = { timestamp: string; avg: number }[];
function toXY(series?: MetricSeries): [number, number][] {
  return (series ?? []).map((p) => [Date.parse(p.timestamp), p.avg]);
}

export function useJetstreamOverview() {
  const router = useRouter();
  const appStore = useAppStore();
  const { t } = useI18n();

  const loading = ref(true);
  const summary = ref<JetStreamClusterSummary | null>(null);
  const streams = ref<JetStreamStreamRow[]>([]);
  const consumers = ref<JetStreamConsumerRow[]>([]);
  const instances = ref<NatsJetStreamInstance[]>([]);
  const messagesSeries = ref<[number, number][]>([]);
  const apiSeries = ref<[number, number][]>([]);
  const ackSeries = ref<[number, number][]>([]);

  const throughputOption = computed<EChartsOption>(() =>
    tsOption([
      { name: t("monitoring.queue.jetstream.seriesMessages"), data: messagesSeries.value, area: true },
      { name: t("monitoring.queue.jetstream.apiTotal"), data: apiSeries.value },
      { name: t("monitoring.queue.jetstream.consumerAck"), data: ackSeries.value },
    ]),
  );

  const topStreams = computed(() => {
    const max = Math.max(1, ...streams.value.map((s) => s.messages));
    return [...streams.value]
      .sort((a, b) => b.messages - a.messages)
      .slice(0, 6)
      .map((s) => ({
        label: s.name,
        sublabel: t("monitoring.queue.jetstream.streamSublabel", { subjects: s.subjects, consumers: s.consumers }),
        value: s.messages,
        percent: (s.messages / max) * 100,
      }));
  });

  // Instances power the overview instances table (row-click opens the detail
  // drawer). Loaded apart from the main Promise.all so a failing instance
  // listing never blanks the cluster summary/streams/consumers.
  async function loadInstances() {
    try {
      instances.value = await listInstances();
    } catch {
      instances.value = [];
    }
  }

  async function load() {
    loading.value = true;
    void loadInstances();
    try {
      const [sum, str, con, metrics] = await Promise.all([
        getClusterSummary(),
        getStreams(),
        getConsumers(),
        getMetrics("cluster"),
      ]);
      summary.value = sum;
      streams.value = str;
      consumers.value = con;
      messagesSeries.value = toXY(metrics.messages);
      apiSeries.value = toXY(metrics.api_total);
      ackSeries.value = toXY(metrics.consumer_ack);
    } catch {
      summary.value = null;
      streams.value = [];
      consumers.value = [];
    } finally {
      loading.value = false;
    }
  }

  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(load, appStore.refreshInterval);
    }
  }

  function goDetail(id: string) {
    router.push({ name: "QueueNatsJetstreamDetail", params: { id } });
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

  return {
    loading,
    summary,
    streams,
    consumers,
    instances,
    throughputOption,
    topStreams,
    load,
    goDetail,
  };
}
