<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// TopologyDetailDrawer — right-side drawer for a clicked topology node.
// Enriched to Namespace-drawer parity: #stats KPI row, status banner, CPU/Mem
// mini charts (real store series or empty-state for kinds with no metric
// source), resource metadata + relationships (TfoKeyValueColor), events, and a
// #foot Close. Built on the shared TfoDetailPanel (layout-store driven).
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import { buildK8sTrendOption } from "../shared/k8sChartOption";
import {
  TfoDetailPanel,
  TfoKeyValueColor,
  TfoBadge,
  TfoStatCard,
  TfoSectionCard,
  TfoChartPanel,
  TfoEmptyState,
  TfoButton,
  TfoIcon,
  type ColorKeyValueRow,
} from "@/platform";
import type { TimeSeriesData } from "@/composables/useKubernetesData";
import type { ResourceEvent } from "@/composables/useResourceEvents";
import type {
  TopologyNode,
  TopologyRelationships,
} from "@/api/kubernetes-topology";
import ResourceEventsSection from "@/components/monitoring/ResourceEventsSection.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";

const props = defineProps<{
  node: TopologyNode | null;
  relationships: TopologyRelationships | null;
  // Loading flag for the (slow, separate) /relationships call ONLY. It must NOT
  // gate the whole panel body — the header, #stats, status banner, metadata and
  // mini charts render immediately; only the Relationships section waits on it.
  relationshipsLoading: boolean;
  metricsSupported: boolean;
  cpuSeries: TimeSeriesData[];
  memorySeries: TimeSeriesData[];
  events: ResourceEvent[];
  eventsLoading: boolean;
}>();

const emit = defineEmits<{ close: [] }>();

const { t } = useI18n();

const title = computed(() =>
  props.node
    ? `${props.node.kind} / ${props.node.name}`
    : t("monitoring.kubernetes.topology.drawerTitle"),
);

const HEALTH_COLOR: Record<string, string> = {
  healthy: "#22c55e",
  degraded: "#f59e0b",
  unhealthy: "#ef4444",
  unknown: "#94a3b8",
};

const isHealthy = computed(() => props.node?.status === "healthy");
const healthColor = computed(() => HEALTH_COLOR[props.node?.status ?? "unknown"]);

// ── Stat row (4 cards, always derivable from node + relationships) ───────────
// Optional-chain the ARRAYS too (relationships may exist while an individual
// list is undefined) — otherwise `.length` throws and crashes the drawer render.
const podCount = computed(() => props.relationships?.pods?.length ?? 0);
const serviceCount = computed(() => props.relationships?.services?.length ?? 0);
const networkPolicyCount = computed(
  () => props.relationships?.networkPolicies?.length ?? 0,
);

// ── Mini charts (reference: NamespaceDetailDrawer miniOption) ────────────────
function miniOption(series: TimeSeriesData[] | undefined, color: string): EChartsOption {
  if (!series?.length || !series[0]?.data?.length) return { series: [] };
  // AGT10013-standard trend builder — no tooltip/grid/legend/dataZoom overrides.
  return buildK8sTrendOption(
    series.map((s) => ({
      name: s.name ?? "",
      data: s.data as [number, number][],
      color,
    })),
  );
}

const cpuMiniOption = computed(() => miniOption(props.cpuSeries, "#6366f1"));
const memoryMiniOption = computed(() => miniOption(props.memorySeries, "#8b5cf6"));

// Raw JSON payload for TfoRawJsonSection (node + relationships as a plain record).
const rawJsonData = computed<Record<string, unknown>>(() => ({
  node: props.node ?? {},
  relationships: props.relationships ?? {},
}));

const metadataRows = computed<ColorKeyValueRow[]>(() => {
  const n = props.node;
  if (!n) return [];
  const rows: ColorKeyValueRow[] = [
    { key: t("monitoring.kubernetes.topology.drawerKind"), value: n.kind, icon: "carbon:cube", iconColor: "#6366f1", mono: true },
    { key: t("monitoring.kubernetes.topology.drawerName"), value: n.name, icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t("monitoring.kubernetes.topology.namespace"), value: n.namespace, icon: "carbon:box", iconColor: "#14b8a6" },
    { key: t("monitoring.kubernetes.topology.health"), value: n.status, icon: "carbon:pulse", iconColor: HEALTH_COLOR[n.status], valueColor: HEALTH_COLOR[n.status] },
  ];
  Object.entries(n.data ?? {}).forEach(([k, v]) => {
    rows.push({ key: k, value: String(v), icon: "carbon:chevron-right", iconColor: "#94a3b8", mono: true });
  });
  return rows;
});

function refList(items: { kind: string; name: string }[] | undefined): string {
  return items?.length ? items.map((r) => `${r.kind}/${r.name}`).join(", ") : "—";
}

const relationshipRows = computed<ColorKeyValueRow[]>(() => {
  const r = props.relationships;
  if (!r) return [];
  return [
    { key: t("monitoring.kubernetes.topology.relOwner"), value: r.owner ? `${r.owner.kind}/${r.owner.name}` : "—", icon: "carbon:parent-child", iconColor: "#6366f1" },
    { key: t("monitoring.kubernetes.topology.relManagedBy"), value: r.managedBy ?? "—", icon: "carbon:deployment-unit-technical", iconColor: "#8b5cf6" },
    { key: t("monitoring.kubernetes.topology.relServices"), value: refList(r.services), icon: "carbon:network-3", iconColor: "#0ea5e9" },
    { key: t("monitoring.kubernetes.topology.relIngresses"), value: refList(r.ingresses), icon: "carbon:traffic-flow", iconColor: "#22c55e" },
    { key: t("monitoring.kubernetes.topology.relConfigRefs"), value: refList(r.configRefs), icon: "carbon:settings", iconColor: "#f59e0b" },
    { key: t("monitoring.kubernetes.topology.relScalers"), value: refList(r.scalers), icon: "carbon:meter", iconColor: "#14b8a6" },
    { key: t("monitoring.kubernetes.topology.relScaleTarget"), value: r.scaleTarget ? `${r.scaleTarget.kind}/${r.scaleTarget.name}` : "—", icon: "carbon:chart-line", iconColor: "#0ea5e9" },
    { key: t("monitoring.kubernetes.topology.relPdbs"), value: refList(r.pdbs), icon: "carbon:security", iconColor: "#ef4444" },
    { key: t("monitoring.kubernetes.topology.relNetworkPolicies"), value: refList(r.networkPolicies), icon: "carbon:locked", iconColor: "#f43f5e" },
    { key: t("monitoring.kubernetes.topology.relConsumers"), value: refList(r.consumers), icon: "carbon:connect", iconColor: "#8b5cf6" },
    { key: t("monitoring.kubernetes.topology.relPods"), value: refList(r.pods), icon: "carbon:container-software", iconColor: "#22c55e" },
  ];
});

// Relationships section empty/placeholder text: a "loading…" hint while the
// slow /relationships call is in flight, then the standard "no relationships"
// once it resolves empty. The rest of the drawer renders without waiting.
const relationshipsEmptyText = computed(() =>
  props.relationshipsLoading
    ? t("monitoring.kubernetes.topology.drawerRelationshipsLoading")
    : t("monitoring.kubernetes.topology.drawerNoRelationships"),
);

const noMetricsBody = computed(() =>
  t("monitoring.kubernetes.topology.drawerNoMetrics", {
    kind: props.node?.kind ?? "",
  }),
);
</script>

<template>
  <!-- Body renders IMMEDIATELY (no whole-panel skeleton). The slow /relationships
       call is scoped to the Relationships section below via relationshipsLoading. -->
  <TfoDetailPanel :title="title" icon="carbon:network-4" :loading="false">
    <template #title-extra>
      <TfoBadge v-if="node" :status="node.status === 'unhealthy' ? 'down' : node.status === 'degraded' ? 'degraded' : node.status === 'healthy' ? 'healthy' : 'unknown'">
        {{ node.status }}
      </TfoBadge>
    </template>

    <!-- Stats row: health / pods / services / network policies -->
    <template
      v-if="node"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:pulse"
        :accent="isHealthy ? 'success' : 'warning'"
        :value-color="healthColor"
        :label="t('monitoring.kubernetes.topology.health')"
        :value="node.status"
      />
      <TfoStatCard
        size="small"
        icon="carbon:container-software"
        accent="primary"
        value-color="#3b82f6"
        :label="t('monitoring.kubernetes.topology.relPods')"
        :value="podCount"
      />
      <TfoStatCard
        size="small"
        icon="carbon:network-3"
        accent="info"
        value-color="#0ea5e9"
        :label="t('monitoring.kubernetes.topology.relServices')"
        :value="serviceCount"
      />
      <TfoStatCard
        size="small"
        icon="carbon:locked"
        accent="info"
        value-color="#f43f5e"
        :label="t('monitoring.kubernetes.topology.relNetworkPolicies')"
        :value="networkPolicyCount"
      />
    </template>

    <template v-if="node">
      <!-- Status Banner -->
      <div
        class="status-banner"
        :class="{ active: isHealthy }"
      >
        <TfoIcon
          :icon="isHealthy ? 'carbon:checkmark-filled' : 'carbon:warning-alt-filled'"
        />
        <span><strong>{{ node.status }}</strong> - {{ node.name }}</span>
      </div>

      <!-- Resource Metrics (CPU + Memory mini charts, or empty-state) -->
      <TfoSectionCard
        :title="t('monitoring.kubernetes.topology.drawerMetricsSection')"
        icon="carbon:chart-line"
      >
        <div
          v-if="metricsSupported"
          class="grid grid--2"
        >
          <TfoChartPanel
            widget-id="K8S10141"
            signal="metrics"
            icon="carbon:chip"
            unit="%"
            :title="t('monitoring.kubernetes.topology.drawerCpuUsage')"
            :subtitle="t('monitoring.kubernetes.topology.drawerCpuUsageSubtitle')"
            :description="t('monitoring.kubernetes.topology.drawerCpuUsage')"
            :option="cpuMiniOption"
            :loading="false"
            :height="CHART_HEIGHT_MINI"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="K8S10142"
            signal="metrics"
            icon="carbon:memory"
            unit="B"
            :title="t('monitoring.kubernetes.topology.drawerMemoryUsage')"
            :subtitle="t('monitoring.kubernetes.topology.drawerMemoryUsageSubtitle')"
            :description="t('monitoring.kubernetes.topology.drawerMemoryUsage')"
            :option="memoryMiniOption"
            :loading="false"
            :height="CHART_HEIGHT_MINI"
            show-query-bar
            :query-collapsed="true"
          />
        </div>
        <TfoEmptyState
          v-else
          icon="carbon:chart-line"
          :title="t('monitoring.kubernetes.topology.drawerNoMetricsTitle')"
          :body="noMetricsBody"
        />
      </TfoSectionCard>

      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.topology.drawerMetadata')"
        icon="carbon:information"
        :rows="metadataRows"
      />

      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.topology.drawerRelationships')"
        icon="carbon:network-4"
        :rows="relationshipRows"
        :empty-text="relationshipsEmptyText"
      />

      <!-- Events -->
      <div class="detail-section">
        <ResourceEventsSection
          :events="events"
          :loading="eventsLoading"
        />
      </div>

      <!-- Raw JSON (standard TfoRawJsonSection — same as every other K8s detail drawer) -->
      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('monitoring.kubernetes.topology.rawJsonTitle')"
        :title="t('monitoring.kubernetes.shared.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <template
      v-if="node"
      #foot
    >
      <TfoButton
        variant="ghost"
        size="sm"
        @click="emit('close')"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/topology-components/TopologyDetailDrawer.scss"></style>
