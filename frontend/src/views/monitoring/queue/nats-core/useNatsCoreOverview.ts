import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { useAppStore } from "@/store";
import {
  getClusterSummary,
  getSubjects,
  getMetrics,
  listInstances,
  type NatsCoreClusterSummary,
  type NatsCoreSubjectRow,
  type NatsCoreInstance,
} from "@/api/queue-nats-core";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";

function toPoints(series?: { timestamp: string; avg: number }[]): [number, number][] {
  return (series ?? []).map((p) => [Date.parse(p.timestamp), p.avg]);
}

export function tsOption(
  series: { name: string; data: [number, number][]; area?: boolean; color?: string }[],
): EChartsOption {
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
      ...(s.color ? { itemStyle: { color: s.color }, lineStyle: { color: s.color } } : {}),
      ...(s.area ? { areaStyle: { opacity: 0.12 } } : {}),
    })),
  };
}

export function useNatsCoreOverview() {
  const router = useRouter();
  const appStore = useAppStore();
  const { t } = useI18n();

  const loading = ref(true);
  const summary = ref<NatsCoreClusterSummary | null>(null);
  const subjects = ref<NatsCoreSubjectRow[]>([]);
  const instances = ref<NatsCoreInstance[]>([]);
  const inSeries = ref<[number, number][]>([]);
  const outSeries = ref<[number, number][]>([]);

  const throughputOption = computed<EChartsOption>(() =>
    tsOption([
      { name: t("monitoring.queue.shared.messagesIn"), data: inSeries.value, area: true, color: "#3b82f6" },
      { name: t("monitoring.queue.shared.messagesOut"), data: outSeries.value, area: true, color: "#22c55e" },
    ]),
  );

  const topSubjects = computed<TopListItem[]>(() => {
    const max = Math.max(1, ...subjects.value.map((s) => s.messagesPerSec));
    return [...subjects.value]
      .sort((a, b) => b.messagesPerSec - a.messagesPerSec)
      .slice(0, 6)
      .map((s) => ({
        label: s.subject,
        sublabel: t("monitoring.queue.natsCore.subjectSublabel", { n: s.subscribers }),
        value: s.messagesPerSec,
        displayValue: t("monitoring.queue.shared.msgPerSecValue", { value: s.messagesPerSec.toLocaleString() }),
        percent: (s.messagesPerSec / max) * 100,
      }));
  });

  // Instances power the overview instances table (row-click opens the detail
  // drawer). Loaded apart from the main Promise.all so a failing instance
  // listing never blanks the cluster summary/subjects.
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
      const [sum, subs, metrics] = await Promise.all([
        getClusterSummary(),
        getSubjects(),
        getMetrics("cluster"),
      ]);
      summary.value = sum;
      subjects.value = subs;
      inSeries.value = toPoints(metrics.in_msgs);
      outSeries.value = toPoints(metrics.out_msgs);
    } catch {
      summary.value = null;
      subjects.value = [];
      inSeries.value = [];
      outSeries.value = [];
    } finally {
      loading.value = false;
    }
  }

  function goDetail(id: string) {
    router.push({ name: "QueueNatsCoreDetail", params: { id } });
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
  watch(() => appStore.globalTimeRange, load);
  watch(() => appStore.refreshInterval, startTimer);

  return {
    loading,
    summary,
    subjects,
    instances,
    topSubjects,
    throughputOption,
    load,
    goDetail,
  };
}
