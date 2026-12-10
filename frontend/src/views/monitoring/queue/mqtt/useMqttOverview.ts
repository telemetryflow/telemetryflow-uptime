import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { h } from "vue";
import type { EChartsOption } from "echarts";
import type { DataTableColumns } from "naive-ui";
import { useAppStore } from "@/store";
import TfoTableActionMenu from "@/platform/components/tables/TfoTableActionMenu.vue";
import { timeCell } from "@/platform/components/tables/tableCells";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";
import {
  getBrokerSummary,
  getTopics,
  getMetrics,
  type MqttBrokerSummary,
  type MqttTopicRow,
} from "@/api/queue-mqtt";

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
 * MQTT broker overview loader.
 * @param options.onView when provided, "view" actions open the right-side
 *   detail drawer instead of navigating to the detail route.
 */
export function useMqttOverview(options?: { onView?: (id: string) => void }) {
  const router = useRouter();
  const appStore = useAppStore();
  const { t } = useI18n();

  const loading = ref(true);
  const summary = ref<MqttBrokerSummary | null>(null);
  const topics = ref<MqttTopicRow[]>([]);
  const publishSeries = ref<[number, number][]>([]);
  const subscribeSeries = ref<[number, number][]>([]);

  const throughputOption = computed(() =>
    tsOption([
      { name: t("monitoring.queue.mqtt.publishRate"), data: publishSeries.value, area: true, color: "var(--primary)" },
      { name: t("monitoring.queue.mqtt.subscribeRate"), data: subscribeSeries.value, color: "var(--success)" },
    ]),
  );

  const topTopics = computed<TopListItem[]>(() => {
    const rows = [...topics.value].sort((a, b) => b.messagesPerSec - a.messagesPerSec).slice(0, 5);
    const max = rows[0]?.messagesPerSec || 1;
    return rows.map((tp) => ({
      label: tp.topic,
      sublabel: t("monitoring.queue.mqtt.topicSublabel", { subscribers: tp.subscribers, qos: tp.qos }),
      value: tp.messagesPerSec,
      displayValue: t("monitoring.queue.shared.msgPerSecValue", { value: Math.round(tp.messagesPerSec).toLocaleString() }),
      percent: Math.round((tp.messagesPerSec / max) * 100),
    }));
  });

  const topRetained = computed<TopListItem[]>(() => {
    const rows = [...topics.value]
      .filter((tp) => tp.retained)
      .sort((a, b) => b.messagesPerSec - a.messagesPerSec)
      .slice(0, 5);
    const max = rows[0]?.messagesPerSec || 1;
    return rows.map((tp) => ({
      label: tp.topic,
      sublabel: t("monitoring.queue.mqtt.retainedSub"),
      value: tp.messagesPerSec,
      displayValue: t("monitoring.queue.shared.msgPerSecValue", { value: Math.round(tp.messagesPerSec).toLocaleString() }),
      percent: Math.round((tp.messagesPerSec / max) * 100),
      color: "var(--info)",
    }));
  });

  function goDetail(id: string) {
    if (options?.onView) {
      options.onView(id);
      return;
    }
    router.push({ name: "QueueMqttDetail", params: { id } });
  }

  const topicColumns = computed<DataTableColumns<MqttTopicRow>>(() => [
    { title: t("monitoring.queue.mqtt.col.topic"), subtitle: t("monitoring.queue.shared.nameCaption"), key: "topic", minWidth: 260 },
    { title: t("monitoring.queue.kafka.col.msgPerSec"), subtitle: t("monitoring.queue.shared.throughputCaption"), key: "messagesPerSec", width: 130 },
    { title: t("monitoring.queue.shared.colSubscribers"), subtitle: t("monitoring.queue.shared.activeCaption"), key: "subscribers", width: 130 },
    { title: t("monitoring.queue.mqtt.col.qos"), subtitle: t("monitoring.queue.mqtt.col.qosCaption"), key: "qos", width: 100 },
    { title: t("monitoring.queue.mqtt.col.retained"), subtitle: t("monitoring.queue.mqtt.col.retainedCaption"), key: "retained", width: 120, render: (row) => (row.retained ? t("monitoring.queue.mqtt.yes") : t("monitoring.queue.mqtt.no")) },
    { title: t("monitoring.queue.mqtt.col.lastPublished"), subtitle: t("monitoring.queue.shared.perSecondCaption"), key: "lastPublishedAt", width: 190, render: (row) => timeCell(row.lastPublishedAt) },
    {
      title: t("monitoring.queue.shared.action"),
      key: "actions",
      align: "center",
      width: 100,
      render: () =>
        h(TfoTableActionMenu, {
          actions: [{ key: "view", label: t("monitoring.queue.shared.view"), icon: "carbon:magnify" }],
          onAction: () => goDetail("mqtt-prod"),
        }),
    },
  ]);

  async function loadAll() {
    loading.value = true;
    try {
      const [s, tp, m] = await Promise.all([
        getBrokerSummary(),
        getTopics(),
        getMetrics("mqtt-prod"),
      ]);
      summary.value = s;
      topics.value = tp;
      publishSeries.value = toPairs(m.publish_rate);
      subscribeSeries.value = toPairs(m.subscribe_rate);
    } catch {
      summary.value = null;
      topics.value = [];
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
    throughputOption,
    topTopics,
    topRetained,
    topicColumns,
    goDetail,
    loadAll,
  };
}
