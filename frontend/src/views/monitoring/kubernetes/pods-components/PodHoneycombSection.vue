<script setup lang="ts">
/**
 * PodHoneycombSection — Datadog-style honeycomb Pod Map for the Kubernetes Pods
 * page, with a Regions → Clusters → Namespaces drill chain above it (mirrors the
 * Infra Host Map, adapted to the K8s hierarchy). Region + Cluster rows show the
 * current scope (display-only); the Namespace row is an interactive filter on the
 * honeycomb. Each pod is a hexagon coloured by the selected metric (CPU / Memory /
 * Disk), with a rich hover tooltip of all three resource bars + pod metadata.
 *
 * All series are derived client-side from the pod list prop — no extra fetch.
 */
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoSectionCard,
  TfoHexGroupGrid,
  TfoHexViewPanel,
  TfoSegmentedControl,
  type HexGroup,
  type HexHost,
  type TfoSegmentOption,
} from "@/platform";
import type { PodTableData } from "../usePodsData";

const props = withDefaults(
  defineProps<{
    pods: PodTableData[];
    regionLabel: string;
    clusterLabel: string;
    loading?: boolean;
  }>(),
  { loading: false },
);

const emit = defineEmits<{ "pod-click": [key: string] }>();

const { t } = useI18n();

type Metric = "cpu" | "memory" | "disk";
const metric = ref<Metric>("cpu");
const selectedNamespace = ref<string | null>(null);
const collapsed = ref(false);

const METRIC_OPTIONS = computed<TfoSegmentOption[]>(() => [
  { value: "cpu", label: t("monitoring.kubernetes.pods.honeycomb.cpu"), icon: "carbon:chip" },
  { value: "memory", label: t("monitoring.kubernetes.pods.honeycomb.memory"), icon: "carbon:chart-histogram" },
  { value: "disk", label: t("monitoring.kubernetes.pods.honeycomb.disk"), icon: "carbon:data-base" },
]);

const metricLabel = computed(() => {
  const found = METRIC_OPTIONS.value.find((o) => o.value === metric.value);
  return found?.label ?? metric.value;
});

// ── Resource parsing (request vs limit → 0–100 saturation) ───────────────────
function parseCpu(v: string): number {
  // → millicores. "250m" → 250, "2" → 2000, "1.5" → 1500.
  const s = (v || "").trim();
  if (!s || s === "0" || s === "0m") return 0;
  if (s.endsWith("m")) return parseFloat(s) || 0;
  return (parseFloat(s) || 0) * 1000;
}
function parseMem(v: string): number {
  // → MiB. Handles Ki/Mi/Gi/Ti (and the K/M/G/T SI variants, approximated).
  const s = (v || "").trim();
  const m = s.match(/^([\d.]+)\s*([KMGTP]i?)?/i);
  if (!m) return parseFloat(s) || 0;
  const n = parseFloat(m[1] ?? "0") || 0;
  const unit = (m[2] || "").toLowerCase();
  const scale: Record<string, number> = {
    ki: 1 / 1024, mi: 1, gi: 1024, ti: 1024 * 1024, pi: 1024 * 1024 * 1024,
    k: 1 / 1024, m: 1, g: 1024, t: 1024 * 1024, p: 1024 * 1024 * 1024,
  };
  return n * (scale[unit] ?? 1);
}
function ratio(req: number, lim: number): number {
  if (lim <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((req / lim) * 100)));
}
function cpuPct(p: PodTableData): number {
  return ratio(parseCpu(p.cpu), parseCpu(p.cpuLimit));
}
function memPct(p: PodTableData): number {
  return ratio(parseMem(p.memory), parseMem(p.memoryLimit));
}
function diskPct(p: PodTableData): number {
  return ratio(parseMem(p.ephemeralStorage), parseMem(p.ephemeralStorageLimit));
}
function metricPct(p: PodTableData): number {
  return metric.value === "memory" ? memPct(p) : metric.value === "disk" ? diskPct(p) : cpuPct(p);
}

// ── Pod status → honeycomb status ────────────────────────────────────────────
function isRunning(p: PodTableData): boolean {
  return /^running$/i.test(p.status) || /^succeeded$/i.test(p.status) || /^completed$/i.test(p.status);
}
function podStatus(p: PodTableData): HexHost["status"] {
  const s = p.status.toLowerCase();
  if (s === "running" || s === "succeeded" || s === "completed") return "healthy";
  if (s === "pending" || s.includes("creating") || s.includes("init")) return "degraded";
  if (s === "failed" || s.includes("crash") || s.includes("error") || s.includes("oom") || s.includes("evicted")) return "down";
  return "unknown";
}

// ── Group chain: Regions → Clusters → Namespaces ─────────────────────────────
const overallHealth = computed(() => {
  if (props.pods.length === 0) return 0;
  return Math.round((props.pods.filter(isRunning).length / props.pods.length) * 100);
});

const regionGroups = computed<HexGroup[]>(() =>
  props.regionLabel
    ? [{ key: props.regionLabel, label: props.regionLabel, count: props.pods.length, pct: overallHealth.value }]
    : [],
);
const clusterGroups = computed<HexGroup[]>(() =>
  props.clusterLabel
    ? [{ key: props.clusterLabel, label: props.clusterLabel, count: props.pods.length, pct: overallHealth.value }]
    : [],
);
const namespaceGroups = computed<HexGroup[]>(() => {
  const map = new Map<string, PodTableData[]>();
  for (const p of props.pods) {
    const ns = p.namespace || "—";
    const arr = map.get(ns) ?? [];
    arr.push(p);
    map.set(ns, arr);
  }
  return [...map.entries()]
    .map(([ns, list]) => ({
      key: ns,
      label: ns,
      count: list.length,
      pct: Math.round((list.filter(isRunning).length / list.length) * 100),
    }))
    .sort((a, b) => b.count - a.count);
});

function toggleNamespace(ns: string): void {
  selectedNamespace.value = selectedNamespace.value === ns ? null : ns;
}
function clearNamespace(): void {
  selectedNamespace.value = null;
}

// ── Honeycomb hosts (pods, filtered by the active namespace) ─────────────────
const visiblePods = computed<PodTableData[]>(() =>
  selectedNamespace.value ? props.pods.filter((p) => (p.namespace || "—") === selectedNamespace.value) : props.pods,
);

const hexHosts = computed<HexHost[]>(() =>
  visiblePods.value.map((p) => ({
    id: p.key || p.name,
    name: p.name,
    status: podStatus(p),
    value: metricPct(p),
    group: p.namespace || "—",
    subtitle: `${p.namespace} · ${p.node}`,
    statusLabel: p.status,
    bars: [
      { label: t("monitoring.kubernetes.pods.honeycomb.cpu"), percent: cpuPct(p), value: `${cpuPct(p)}%` },
      { label: t("monitoring.kubernetes.pods.honeycomb.memory"), percent: memPct(p), value: `${memPct(p)}%` },
      { label: t("monitoring.kubernetes.pods.honeycomb.disk"), percent: diskPct(p), value: `${diskPct(p)}%` },
    ],
    meta: [
      { label: t("monitoring.kubernetes.pods.honeycomb.metaNamespace"), value: p.namespace, icon: "carbon:cube" },
      { label: t("monitoring.kubernetes.pods.honeycomb.metaNode"), value: p.node, icon: "carbon:bare-metal-server" },
      { label: t("monitoring.kubernetes.pods.honeycomb.metaQos"), value: p.qos, icon: "carbon:meter" },
      { label: t("monitoring.kubernetes.pods.honeycomb.metaRestarts"), value: String(p.restarts), icon: "carbon:restart" },
      { label: t("monitoring.kubernetes.pods.honeycomb.metaAge"), value: p.age, icon: "carbon:time" },
    ],
  })),
);
</script>

<template>
  <!-- Regions → Clusters → Namespaces drill chain -->
  <TfoHexGroupGrid
    :title="t('monitoring.kubernetes.pods.honeycomb.regionsTitle')"
    icon="carbon:location"
    :groups="regionGroups"
    :selectable="false"
    :count-label="t('monitoring.kubernetes.pods.honeycomb.regionsUnit')"
  />
  <TfoHexGroupGrid
    :title="t('monitoring.kubernetes.pods.honeycomb.clustersTitle')"
    icon="carbon:kubernetes"
    :groups="clusterGroups"
    :selectable="false"
    :count-label="t('monitoring.kubernetes.pods.honeycomb.clustersUnit')"
  />
  <TfoHexGroupGrid
    :title="t('monitoring.kubernetes.pods.honeycomb.namespacesTitle')"
    icon="carbon:cube"
    :groups="namespaceGroups"
    :selected="selectedNamespace"
    :count-label="t('monitoring.kubernetes.pods.honeycomb.namespacesUnit')"
    @select="toggleNamespace"
    @clear="clearNamespace"
  />

  <!-- Honeycomb Pod Map -->
  <TfoSectionCard
    :title="t('monitoring.kubernetes.pods.honeycomb.mapTitle')"
    icon="carbon:hexagon-outline"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-info">
        <span class="badge-number">{{ visiblePods.length }}</span>
        {{ t('monitoring.kubernetes.pods.honeycomb.totalPods') }}
      </span>
      <TfoSegmentedControl
        v-model="metric"
        :options="METRIC_OPTIONS"
        size="small"
      />
    </template>

    <TfoHexViewPanel
      :hosts="hexHosts"
      :metric-label="metricLabel"
      :loading="loading"
      :radius="58"
      grid-mode
      @host-click="emit('pod-click', $event)"
    />
  </TfoSectionCard>
</template>
