import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { h } from "vue";
import { NTag } from "naive-ui";
import type { EChartsOption } from "echarts";
import type { DataTableColumns } from "naive-ui";
import { useAppStore } from "@/store";
import TfoTableActionMenu from "@/platform/components/tables/TfoTableActionMenu.vue";
import { timeCell } from "@/platform/components/tables/tableCells";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";
import {
  getSummary,
  getSubscriptions,
  getMetrics,
  type PubSubSummary,
  type PubSubSubscriptionRow,
} from "@/api/queue-pubsub";

// `color` is applied to the ECharts line/itemStyle on a <canvas>, which CANNOT
// resolve CSS custom properties — always pass a real hex (a `var(--…)` renders BLACK).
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

function statusTagType(status: string): "success" | "warning" | "error" | "default" {
  if (status === "active") return "success";
  if (status === "paused") return "warning";
  if (status === "error") return "error";
  return "default";
}

/**
 * Pub/Sub overview loader.
 * @param options.onView when provided, "view" actions open the right-side
 *   detail drawer instead of navigating to the detail route.
 */
export function usePubSubOverview(options?: { onView?: (id: string) => void }) {
  const router = useRouter();
  const appStore = useAppStore();
  const { t } = useI18n();

  const loading = ref(true);
  const summary = ref<PubSubSummary | null>(null);
  const subscriptions = ref<PubSubSubscriptionRow[]>([]);
  const publishSeries = ref<[number, number][]>([]);
  const subscribeSeries = ref<[number, number][]>([]);

  const throughputOption = computed(() =>
    tsOption([
      { name: t("monitoring.queue.shared.publishRate"), data: publishSeries.value, area: true, color: "#0d9488" },
      { name: t("monitoring.queue.pubsub.subscribeRate"), data: subscribeSeries.value, color: "#22c55e" },
    ]),
  );

  const topSubsByUnacked = computed<TopListItem[]>(() => {
    const rows = [...subscriptions.value].sort((a, b) => b.unacked - a.unacked).slice(0, 5);
    const max = rows[0]?.unacked || 1;
    return rows.map((s) => ({
      label: s.subscription.split("/").pop() ?? s.subscription,
      sublabel: t("monitoring.queue.pubsub.subSublabel", { unacked: s.unacked }),
      value: s.unacked,
      displayValue: t("monitoring.queue.pubsub.unackedValue", { value: s.unacked.toLocaleString() }),
      percent: Math.round((s.unacked / max) * 100),
      color: "var(--warning)",
    }));
  });

  const topByAckRate = computed<TopListItem[]>(() => {
    const rows = [...subscriptions.value].sort((a, b) => b.ackRate - a.ackRate).slice(0, 5);
    const max = rows[0]?.ackRate || 1;
    return rows.map((s) => ({
      label: s.subscription.split("/").pop() ?? s.subscription,
      sublabel: s.topic.split("/").pop() ?? s.topic,
      value: s.ackRate,
      displayValue: t("monitoring.queue.shared.msgPerSecValue", { value: Math.round(s.ackRate).toLocaleString() }),
      percent: Math.round((s.ackRate / max) * 100),
    }));
  });

  function goDetail(id: string) {
    if (options?.onView) {
      options.onView(id);
      return;
    }
    router.push({ name: "QueuePubSubDetail", params: { id } });
  }

  const subscriptionColumns = computed<DataTableColumns<PubSubSubscriptionRow>>(() => [
    { title: t("monitoring.queue.pubsub.col.subscription"), subtitle: t("monitoring.queue.shared.nameCaption"), key: "subscription", minWidth: 280 },
    { title: t("monitoring.queue.kafka.col.topic"), subtitle: t("monitoring.queue.shared.nameCaption"), key: "topic", minWidth: 240 },
    { title: t("monitoring.queue.pubsub.col.ackRate"), subtitle: t("monitoring.queue.shared.throughputCaption"), key: "ackRate", width: 120 },
    { title: t("monitoring.queue.shared.colUnacked"), subtitle: t("monitoring.queue.shared.unacknowledgedCaption"), key: "unacked", width: 130 },
    { title: t("monitoring.queue.pubsub.col.deadLetter"), subtitle: t("monitoring.queue.pubsub.col.deadLetterCaption"), key: "deadLetter", width: 130, render: (row) => (row.deadLetter ? t("monitoring.queue.mqtt.yes") : t("monitoring.queue.mqtt.no")) },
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
          onAction: () => goDetail("pubsub-prod"),
        }),
    },
  ]);

  async function loadAll() {
    loading.value = true;
    try {
      const [s, subs, m] = await Promise.all([
        getSummary(),
        getSubscriptions(),
        getMetrics("pubsub-prod"),
      ]);
      summary.value = s;
      subscriptions.value = subs;
      publishSeries.value = toPairs(m.publish_rate);
      subscribeSeries.value = toPairs(m.subscribe_rate);
    } catch {
      summary.value = null;
      subscriptions.value = [];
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
    subscriptions,
    throughputOption,
    topSubsByUnacked,
    topByAckRate,
    subscriptionColumns,
    goDetail,
    loadAll,
  };
}
