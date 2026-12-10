import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { useAppStore } from "@/store";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";
import {
  getClusterSummary,
  getTopics,
  getConsumerGroups,
  getMetrics,
  type ConfluentClusterSummary,
  type ConfluentTopicRow,
  type ConfluentConsumerGroupRow,
} from "@/api/queue-confluent-kafka";

const CONFLUENT_OVERVIEW_INSTANCE = "confluent-prod";

export function tsOption(
  series: Array<{ name: string; data: [number, number][]; area?: boolean; color?: string }>,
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

function toSeries(rows?: Array<{ timestamp: string; avg: number }>): [number, number][] {
  return (rows ?? []).map((r) => [Date.parse(r.timestamp), r.avg]);
}

/**
 * Confluent cluster overview loader.
 * @param options.onView when provided, "view" actions open the right-side
 *   detail drawer instead of navigating to the detail route.
 */
export function useConfluentOverview(options?: { onView?: (id: string) => void }) {
  const router = useRouter();
  const appStore = useAppStore();
  const { t } = useI18n();

  const loading = ref(true);
  const summary = ref<ConfluentClusterSummary | null>(null);
  const topics = ref<ConfluentTopicRow[]>([]);
  const consumerGroups = ref<ConfluentConsumerGroupRow[]>([]);
  const messagesInSeries = ref<[number, number][]>([]);
  const messagesOutSeries = ref<[number, number][]>([]);

  const statValueMap = computed<Record<string, number>>(() => ({
    brokers: summary.value?.brokers ?? 0,
    topics: summary.value?.topics ?? 0,
    partitions: summary.value?.partitions ?? 0,
    messagesInPerSec: summary.value?.messagesInPerSec ?? 0,
    totalConsumerLag: summary.value?.totalConsumerLag ?? 0,
    underReplicatedPartitions: summary.value?.underReplicatedPartitions ?? 0,
    schemaRegistryCount: summary.value?.schemaRegistryCount ?? 0,
    connectConnectors: summary.value?.connectConnectors ?? 0,
    connectTasks: summary.value?.connectTasks ?? 0,
    ksqlQueries: summary.value?.ksqlQueries ?? 0,
  }));

  const throughputOption = computed<EChartsOption>(() =>
    tsOption([
      { name: t("monitoring.queue.shared.messagesInPerSec"), data: messagesInSeries.value, area: true, color: "#3b82f6" },
      { name: t("monitoring.queue.shared.messagesOutPerSec"), data: messagesOutSeries.value, color: "#10b981" },
    ]),
  );

  const topTopics = computed<TopListItem[]>(() => {
    const max = Math.max(1, ...topics.value.map((tp) => tp.messagesPerSec));
    return [...topics.value]
      .sort((a, b) => b.messagesPerSec - a.messagesPerSec)
      .slice(0, 6)
      .map((tp) => ({
        label: tp.name,
        sublabel: t("monitoring.queue.shared.partitionsSub", { n: tp.partitions }),
        value: tp.messagesPerSec,
        displayValue: t("monitoring.queue.shared.msgPerSecValue", { value: tp.messagesPerSec.toLocaleString() }),
        percent: Math.round((tp.messagesPerSec / max) * 100),
      }));
  });

  const topConsumerGroups = computed<TopListItem[]>(() => {
    const max = Math.max(1, ...consumerGroups.value.map((g) => g.totalLag));
    return [...consumerGroups.value]
      .sort((a, b) => b.totalLag - a.totalLag)
      .slice(0, 6)
      .map((g) => ({
        label: g.groupId,
        sublabel: t("monitoring.queue.shared.membersStateSub", { members: g.members, state: g.state }),
        value: g.totalLag,
        displayValue: t("monitoring.queue.shared.lagValue", { value: g.totalLag.toLocaleString() }),
        percent: Math.round((g.totalLag / max) * 100),
        trend: g.totalLag > 0 ? ("up" as const) : ("flat" as const),
      }));
  });

  async function load() {
    loading.value = true;
    try {
      const { start, end } = appStore.globalTimeRange;
      const [s, t, g, metrics] = await Promise.all([
        getClusterSummary(),
        getTopics(),
        getConsumerGroups(),
        getMetrics(CONFLUENT_OVERVIEW_INSTANCE, new Date(start).toISOString(), new Date(end).toISOString()),
      ]);
      summary.value = s;
      topics.value = t;
      consumerGroups.value = g;
      messagesInSeries.value = toSeries(metrics.messages_in_per_sec);
      messagesOutSeries.value = toSeries(metrics.messages_out_per_sec);
    } catch {
      summary.value = null;
      topics.value = [];
      consumerGroups.value = [];
      messagesInSeries.value = [];
      messagesOutSeries.value = [];
    } finally {
      loading.value = false;
    }
  }

  function goDetail(id: string) {
    if (options?.onView) {
      options.onView(id);
      return;
    }
    router.push({ name: "QueueConfluentKafkaDetail", params: { id } });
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

  return {
    loading,
    summary,
    topics,
    consumerGroups,
    statValueMap,
    throughputOption,
    topTopics,
    topConsumerGroups,
    load,
    goDetail,
  };
}
