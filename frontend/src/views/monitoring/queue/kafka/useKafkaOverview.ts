import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { h } from "vue";
import type { EChartsOption } from "echarts";
import type { DataTableColumns } from "naive-ui";
import { useAppStore } from "@/store";
import TfoTableActionMenu from "@/platform/components/tables/TfoTableActionMenu.vue";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";
import {
  getClusterSummary,
  getTopics,
  getConsumerGroups,
  getMetrics,
  type KafkaClusterSummary,
  type KafkaTopicRow,
  type KafkaConsumerGroupRow,
} from "@/api/queue-kafka";

export function tsOption(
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

function toPairs(series: { timestamp: string; avg: number }[] | undefined): [number, number][] {
  return (series ?? []).map((p) => [Date.parse(p.timestamp), p.avg]);
}

/**
 * Kafka cluster overview loader.
 * @param options.onView when provided, "view" actions open the right-side
 *   detail drawer instead of navigating to the detail route.
 */
export function useKafkaOverview(options?: { onView?: (id: string) => void }) {
  const router = useRouter();
  const appStore = useAppStore();
  const { t } = useI18n();

  const loading = ref(true);
  const summary = ref<KafkaClusterSummary | null>(null);
  const topics = ref<KafkaTopicRow[]>([]);
  const groups = ref<KafkaConsumerGroupRow[]>([]);
  const messagesInSeries = ref<[number, number][]>([]);
  const messagesOutSeries = ref<[number, number][]>([]);

  const throughputOption = computed(() =>
    tsOption([
      { name: t("monitoring.queue.shared.messagesInPerSec"), data: messagesInSeries.value, area: true, color: "var(--primary)" },
      { name: t("monitoring.queue.shared.messagesOutPerSec"), data: messagesOutSeries.value, color: "var(--success)" },
    ]),
  );

  const topTopics = computed<TopListItem[]>(() => {
    const rows = [...topics.value].sort((a, b) => b.messagesPerSec - a.messagesPerSec).slice(0, 5);
    const max = rows[0]?.messagesPerSec || 1;
    return rows.map((tp) => ({
      label: tp.name,
      sublabel: t("monitoring.queue.kafka.topicSublabel", { partitions: tp.partitions, rf: tp.replicationFactor }),
      value: tp.messagesPerSec,
      displayValue: t("monitoring.queue.shared.msgPerSecValue", { value: Math.round(tp.messagesPerSec).toLocaleString() }),
      percent: Math.round((tp.messagesPerSec / max) * 100),
    }));
  });

  const topGroupsByLag = computed<TopListItem[]>(() => {
    const rows = [...groups.value].sort((a, b) => b.totalLag - a.totalLag).slice(0, 5);
    const max = rows[0]?.totalLag || 1;
    return rows.map((g) => ({
      label: g.groupId,
      sublabel: t("monitoring.queue.kafka.groupSublabel", { members: g.members, state: g.state }),
      value: g.totalLag,
      displayValue: t("monitoring.queue.shared.lagValue", { value: g.totalLag.toLocaleString() }),
      percent: Math.round((g.totalLag / max) * 100),
      color: "var(--warning)",
    }));
  });

  function goDetail(id: string) {
    if (options?.onView) {
      options.onView(id);
      return;
    }
    router.push({ name: "QueueKafkaDetail", params: { id } });
  }

  const groupColumns = computed<DataTableColumns<KafkaConsumerGroupRow>>(() => [
    { title: t("monitoring.queue.kafka.col.groupId"), subtitle: t("monitoring.queue.kafka.col.groupIdCaption"), key: "groupId", minWidth: 220 },
    { title: t("monitoring.queue.kafka.col.state"), subtitle: t("monitoring.queue.kafka.col.stateCaption"), key: "state", width: 130 },
    { title: t("monitoring.queue.kafka.col.members"), subtitle: t("monitoring.queue.kafka.col.membersCaption"), key: "members", width: 110 },
    { title: t("monitoring.queue.shared.topics"), subtitle: t("monitoring.queue.kafka.col.topicsSubscribedCaption"), key: "topics", width: 110 },
    { title: t("monitoring.queue.kafka.col.totalLag"), subtitle: t("monitoring.queue.kafka.col.totalLagCaption"), key: "totalLag", width: 130 },
  ]);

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
          onAction: () => goDetail("kafka-prod"),
        }),
    },
  ]);

  async function loadAll() {
    loading.value = true;
    try {
      const [s, t, g, m] = await Promise.all([
        getClusterSummary(),
        getTopics(),
        getConsumerGroups(),
        getMetrics("kafka-prod"),
      ]);
      summary.value = s;
      topics.value = t;
      groups.value = g;
      messagesInSeries.value = toPairs(m.messages_in_per_sec);
      messagesOutSeries.value = toPairs(m.bytes_out_per_sec);
    } catch {
      summary.value = null;
      topics.value = [];
      groups.value = [];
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

  return {
    loading,
    summary,
    topics,
    groups,
    throughputOption,
    topTopics,
    topGroupsByLag,
    groupColumns,
    topicColumns,
    goDetail,
    loadAll,
  };
}
