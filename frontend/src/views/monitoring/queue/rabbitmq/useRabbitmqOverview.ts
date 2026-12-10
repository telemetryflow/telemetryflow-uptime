import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { useAppStore } from "@/store";
import {
  getClusterSummary,
  getQueues,
  getExchanges,
  getMetrics,
  type RabbitmqClusterSummary,
  type RabbitmqQueueRow,
  type RabbitmqExchangeRow,
} from "@/api/queue-rabbitmq";

const RABBITMQ_INSTANCE_ID = "rabbitmq-prod";

function tsOption(
  series: { name: string; data: [number, number][]; area?: boolean; color?: string }[],
): EChartsOption {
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
      ...(s.color ? { itemStyle: { color: s.color }, lineStyle: { color: s.color } } : {}),
      ...(s.area ? { areaStyle: { opacity: 0.12 } } : {}),
    })),
  };
}

function toPoints(series?: { timestamp: string; avg: number }[]): [number, number][] {
  return (series ?? []).map((p) => [Date.parse(p.timestamp), p.avg]);
}

export function useRabbitmqOverview() {
  const router = useRouter();
  const appStore = useAppStore();
  const { t } = useI18n();

  const loading = ref(true);
  const summary = ref<RabbitmqClusterSummary | null>(null);
  const queues = ref<RabbitmqQueueRow[]>([]);
  const exchanges = ref<RabbitmqExchangeRow[]>([]);
  const publishSeries = ref<[number, number][]>([]);
  const deliverSeries = ref<[number, number][]>([]);

  async function load() {
    loading.value = true;
    try {
      const { start, end } = appStore.globalTimeRange;
      const [s, q, e, metrics] = await Promise.all([
        getClusterSummary(),
        getQueues(),
        getExchanges(),
        getMetrics(RABBITMQ_INSTANCE_ID, new Date(start).toISOString(), new Date(end).toISOString()),
      ]);
      summary.value = s;
      queues.value = q;
      exchanges.value = e;
      publishSeries.value = toPoints(metrics.publish_rate);
      deliverSeries.value = toPoints(metrics.deliver_rate);
    } catch {
      summary.value = null;
      queues.value = [];
      exchanges.value = [];
      publishSeries.value = [];
      deliverSeries.value = [];
    } finally {
      loading.value = false;
    }
  }

  const throughputOption = computed<EChartsOption>(() =>
    tsOption([
      { name: t("monitoring.queue.shared.publishRate"), data: publishSeries.value, color: "#f97316", area: true },
      { name: t("monitoring.queue.shared.deliverRate"), data: deliverSeries.value, color: "#22c55e" },
    ]),
  );

  const topQueues = computed(() => {
    const items = [...queues.value].sort(
      (a, b) => b.messagesReady + b.messagesUnacked - (a.messagesReady + a.messagesUnacked),
    );
    const max = items.length ? items[0].messagesReady + items[0].messagesUnacked : 1;
    return items.slice(0, 6).map((q) => {
      const depth = q.messagesReady + q.messagesUnacked;
      return {
        label: q.name,
        sublabel: q.vhost,
        value: depth,
        displayValue: depth.toLocaleString(),
        percent: max > 0 ? Math.round((depth / max) * 100) : 0,
      };
    });
  });

  function goDetail(id: string) {
    router.push({ name: "QueueRabbitmqDetail", params: { id } });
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

  return {
    loading,
    summary,
    queues,
    exchanges,
    throughputOption,
    topQueues,
    load,
    goDetail,
  };
}
