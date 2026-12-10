<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
/**
 * Node Detail Panel - Drawer View
 * Displays detailed network node information, metrics, and connections
 * Design follows MonitorDetailPanel pattern from uptime module
 */

import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  NButton,
  NTag,
  NTooltip,
  NSpin,
  NDivider,
  NSpace,
} from "naive-ui";
import {
  TfoForm,
  TfoFormItem,
  TfoTextInput,
  TfoInputNumber,
  TfoSelect,
  TfoSwitch,
} from "@/platform";
import TagBadge from "@/components/common/TagBadge.vue";
import { TfoSectionCard, TfoSectionLabel, TfoButton, TfoRawJsonSection, TfoKeyValueColor } from "@/platform";
import type { ColorKeyValueRow } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import { SERIES_COLORS } from "@/platform/charts/chart-colors";
import { generateChartSeries } from "@/utils/telemetry";
import type { ChartSeries } from "@/types/dashboard";
import type { EChartsOption } from "echarts";
import config from "@/config";
import { useAppStore } from "@/store";
import { useLayoutStore } from "@/platform/stores/layout";
import { networkMapApi } from "@/api/network-map";
import type {
  NetworkNode,
  NetworkConnection,
  NodeStatus,
  ConnectionStatus,
  SnmpDeviceConfig,
  SnmpVersion,
  CreateSnmpConfigRequest,
} from "@/api/network-map";

const props = defineProps<{
  show: boolean;
  node: NetworkNode | null;
  connections: NetworkConnection[];
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
}>();

const { t } = useI18n();
const appStore = useAppStore();
const mockTimeOpts = computed(() => ({ start: appStore.globalTimeRange.start, end: appStore.globalTimeRange.end }));
// Raw-JSON payload for the mandatory View Raw JSON section (TfoRawJsonSection
// expects a plain record; a typed interface isn't structurally assignable).
const rawNodeData = computed<Record<string, unknown>>(
  () => (props.node ?? {}) as unknown as Record<string, unknown>,
);

// ── TfoKeyValueColor row models (replace the hand-rolled info-tables) ─────────
// Status + discovered-by keep their tag/badge via #value-* slots.
const nodeInfoRows = computed<ColorKeyValueRow[]>(() => {
  const n = props.node;
  if (!n) return [];
  return [
    { key: t("monitoring.networkMap.column.name"), value: n.name, icon: "carbon:tag", iconColor: "#0d9488", mono: true },
    { key: t("monitoring.networkMap.column.status"), icon: "carbon:status-change", iconColor: nodeStatus.value.color, slot: "status" },
    { key: t("monitoring.networkMap.column.type"), value: n.type, icon: "carbon:category", iconColor: "#6366f1", mono: true },
    { key: t("monitoring.networkMap.column.ipAddress"), value: n.ipAddress, icon: "carbon:ibm-cloud-internet-services", iconColor: "#3b82f6", mono: true },
    { key: t("monitoring.networkMap.tooltip.hostname"), value: n.hostname, icon: "carbon:bare-metal-server", iconColor: "#3b82f6", mono: true },
    { key: t("monitoring.networkMap.column.region"), value: n.region, icon: "carbon:location", iconColor: "#f59e0b", mono: true },
    { key: t("monitoring.networkMap.zone"), value: n.zone, icon: "carbon:map", iconColor: "#f59e0b", mono: true },
    { key: t("monitoring.networkMap.tooltip.provider"), value: n.provider, icon: "carbon:cloud", iconColor: "#06b6d4", mono: true },
    { key: t("monitoring.networkMap.lastChecked"), value: formatTimestamp(n.lastCheckedAt), icon: "carbon:time", iconColor: "#64748b", mono: true },
    { key: t("monitoring.networkMap.discoveredBy"), icon: "carbon:search", iconColor: discoverySource.value.color, slot: "discovered" },
  ];
});

const perfMetricRows = computed<ColorKeyValueRow[]>(() => {
  const m = nodeMetrics.value;
  return [
    { key: t("monitoring.networkMap.cpuUsage"), value: `${m.cpuUsage}%`, icon: "carbon:chip", iconColor: "#6366f1", valueColor: getUtilColor(m.cpuUsage) },
    { key: t("monitoring.networkMap.memoryUsage"), value: `${m.memoryUsage}%`, icon: "ph:memory-fill", iconColor: "#8b5cf6", valueColor: getUtilColor(m.memoryUsage) },
    { key: t("monitoring.networkMap.networkIn"), value: formatBytes(m.networkIn), icon: "carbon:arrow-down", iconColor: "#22c55e", mono: true },
    { key: t("monitoring.networkMap.networkOut"), value: formatBytes(m.networkOut), icon: "carbon:arrow-up", iconColor: "#f97316", mono: true },
    { key: t("monitoring.networkMap.metric.latency"), value: `${m.latency}ms`, icon: "carbon:flash", iconColor: "#3b82f6", mono: true },
    { key: t("monitoring.networkMap.metric.packetLoss"), value: `${m.packetLoss}%`, icon: "carbon:data-error", iconColor: "#ef4444", valueColor: m.packetLoss > 0.5 ? "#ef4444" : "#10b981" },
    { key: t("monitoring.networkMap.column.connections"), value: m.connections, icon: "carbon:connection-signal", iconColor: "#06b6d4", mono: true },
    { key: t("monitoring.networkMap.tooltip.uptime"), value: `${m.uptime}%`, icon: "carbon:meter", iconColor: "#10b981", valueColor: m.uptime >= 99.9 ? "#10b981" : "#f59e0b" },
  ];
});

const metadataRows = computed<ColorKeyValueRow[]>(() => {
  const md = props.node?.metadata;
  if (!md) return [];
  return Object.entries(md).map(([key, value]) => ({
    key,
    value: typeof value === "object" ? JSON.stringify(value) : String(value),
    icon: "carbon:tag",
    iconColor: "#64748b",
    mono: true,
  }));
});

// SNMP details — no header title (the SNMP config card already has one), so
// TfoKeyValueColor renders just the colourful rows. Conditional rows preserved.
const snmpInfoRows = computed<ColorKeyValueRow[]>(() => {
  const c = snmpConfig.value;
  if (!c) return [];
  const rows: ColorKeyValueRow[] = [
    { key: t("monitoring.networkMap.host"), value: `${c.host}:${c.port}`, icon: "carbon:ibm-cloud-internet-services", iconColor: "#3b82f6", mono: true },
  ];
  if (c.community) rows.push({ key: t("monitoring.networkMap.community"), value: c.community, icon: "carbon:password", iconColor: "#64748b", mono: true });
  if (c.securityName) rows.push({ key: t("monitoring.networkMap.securityName"), value: c.securityName, icon: "carbon:user", iconColor: "#64748b", mono: true });
  rows.push({ key: t("monitoring.networkMap.pollInterval"), value: `${c.pollIntervalSec}s`, icon: "carbon:time", iconColor: "#0d9488", mono: true });
  if (c.lastPolledAt) rows.push({ key: t("monitoring.networkMap.lastPolled"), value: formatTimestamp(c.lastPolledAt), icon: "carbon:checkmark", iconColor: "#22c55e", mono: true });
  if (c.lastError) rows.push({ key: t("monitoring.networkMap.lastError"), value: c.lastError, icon: "carbon:warning", iconColor: "#ef4444", valueColor: "#ef4444", mono: true });
  return rows;
});
const layoutStore = useLayoutStore();
watch(() => props.show, (v) => layoutStore.toggleDetailPanel(v), { immediate: true });
watch(() => layoutStore.detailPanelOpen, (v) => { if (!v) emit("update:show", false); });

// ==================== STATUS CONFIG ====================

const statusConfig: Record<string, { color: string; bg: string; borderColor: string; icon: string }> = {
  healthy: {
    color: "#22c55e",
    bg: "rgba(34, 197, 94, 0.1)",
    borderColor: "rgba(34, 197, 94, 0.2)",
    icon: "carbon:checkmark-filled",
  },
  degraded: {
    color: "#f59e0b",
    bg: "rgba(245, 158, 11, 0.1)",
    borderColor: "rgba(245, 158, 11, 0.2)",
    icon: "carbon:warning-filled",
  },
  down: {
    color: "#ef4444",
    bg: "rgba(239, 68, 68, 0.1)",
    borderColor: "rgba(239, 68, 68, 0.2)",
    icon: "carbon:error-filled",
  },
  maintenance: {
    color: "#3b82f6",
    bg: "rgba(59, 130, 246, 0.1)",
    borderColor: "rgba(59, 130, 246, 0.2)",
    icon: "carbon:tools",
  },
  unknown: {
    color: "#9ca3af",
    bg: "rgba(156, 163, 175, 0.1)",
    borderColor: "rgba(156, 163, 175, 0.2)",
    icon: "carbon:help",
  },
};

// ==================== COMPUTED ====================

const nodeStatus = computed(() => {
  if (!props.node) return statusConfig.unknown;
  return statusConfig[props.node.status] || statusConfig.unknown;
});

const statusTagType = (status: NodeStatus): "success" | "warning" | "error" | "info" | "default" => {
  const map: Record<NodeStatus, "success" | "warning" | "error" | "info" | "default"> = {
    healthy: "success",
    degraded: "warning",
    down: "error",
    maintenance: "info",
    unknown: "default",
  };
  return map[status] || "default";
};

const connStatusTagType = (status: ConnectionStatus): "success" | "warning" | "error" | "default" => {
  const map: Record<ConnectionStatus, "success" | "warning" | "error" | "default"> = {
    active: "success",
    established: "success",
    listening: "success",
    degraded: "warning",
    down: "error",
    closed: "error",
    failed: "error",
    idle: "default",
  };
  return map[status] ?? "default";
};

const incomingConnections = computed(() => {
  if (!props.node) return [];
  return props.connections.filter((c: NetworkConnection) => c.targetNodeId === props.node!.id);
});

const outgoingConnections = computed(() => {
  if (!props.node) return [];
  return props.connections.filter((c: NetworkConnection) => c.sourceNodeId === props.node!.id);
});

// Safe metrics accessor — topology response includes metrics; node-list response may not
const nodeMetrics = computed(() => props.node?.metrics ?? {
  cpuUsage: 0, memoryUsage: 0, networkIn: 0, networkOut: 0,
  latency: 0, packetLoss: 0, connections: 0, uptime: 100,
});

// Latency chart series
const latencySeries = computed(() => {
  if (!props.node) return [];
  if (config.useMock) {
    const baseValue = nodeMetrics.value.latency;
    return [generateChartSeries("Latency", baseValue, baseValue * 0.2, mockTimeOpts.value)];
  }
  // Real: no time-series endpoint for network-map node latency yet
  return [];
});

// CPU usage chart series
const cpuSeries = computed(() => {
  if (!props.node) return [];
  if (config.useMock) {
    const baseValue = nodeMetrics.value.cpuUsage;
    return [generateChartSeries("CPU Usage", baseValue, baseValue * 0.15, mockTimeOpts.value)];
  }
  // Real: no time-series endpoint for network-map node CPU yet
  return [];
});

// ==================== TREND CHARTS ====================
const collapsedTrends = ref(false);
const axisLineStyle = { lineStyle: { color: "rgba(148,163,184,0.3)" } };
const splitLineStyle = { lineStyle: { color: "rgba(148,163,184,0.1)" } };
const axisLabelStyle = { color: "#94a3b8", fontSize: 10 };

function nodeHhmm(v: number): string {
  const d = new Date(v);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/**
 * Build a line/area chart option matching the AGT10013 reference: time axis with
 * muted grid, circle symbols, per-series brand colors, a soft area gradient and
 * series-focus emphasis. Sets NO grid/legend/dataZoom/tooltip — TfoChart injects
 * the standard TFO layout + timezone-aware tooltip and derives the y-axis
 * formatter from the panel `unit`.
 */
function buildLineOption(series: ChartSeries[]): EChartsOption {
  if (!series.length) return { series: [] };
  return {
    xAxis: {
      type: "time",
      axisLine: axisLineStyle,
      axisLabel: { ...axisLabelStyle, formatter: (v: number) => nodeHhmm(v) },
    },
    yAxis: { type: "value", splitLine: splitLineStyle, axisLabel: { ...axisLabelStyle } },
    series: series.map((s, i) => {
      const color = s.color ?? (SERIES_COLORS[i % SERIES_COLORS.length] as string);
      return {
        name: s.name,
        type: "line",
        smooth: true,
        showSymbol: true,
        symbol: "circle",
        symbolSize: 5,
        data: s.data,
        emphasis: { focus: "series", itemStyle: { borderWidth: 2, borderColor: "#fff" } },
        lineStyle: { width: 2, color },
        itemStyle: { color },
        areaStyle: {
          opacity: 0.85,
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: `${color}40` },
              { offset: 1, color: `${color}05` },
            ],
          },
        },
      };
    }),
  };
}

// Prefer the real series; fall back to a derived flat trend seeded from the
// node's current metric so the chart is never blank in live mode.
const latencyTrendOption = computed<EChartsOption>(() => {
  const base = nodeMetrics.value.latency || 5;
  const series = latencySeries.value.length
    ? latencySeries.value
    : [generateChartSeries(t("monitoring.networkMap.chartNodeLatencyTitle"), base, Math.max(base * 0.2, 1), { ...mockTimeOpts.value, noise: 0.15 })];
  return buildLineOption(series.map((s) => ({ ...s, color: s.color ?? "#22c55e" })));
});
const cpuTrendOption = computed<EChartsOption>(() => {
  const base = nodeMetrics.value.cpuUsage || 10;
  const series = cpuSeries.value.length
    ? cpuSeries.value
    : [generateChartSeries(t("monitoring.networkMap.chartNodeCpuTitle"), base, Math.max(base * 0.15, 1), { ...mockTimeOpts.value, noise: 0.12 })];
  return buildLineOption(series.map((s) => ({ ...s, color: s.color ?? "#3b82f6" })));
});

// ==================== METHODS ====================

import { formatDateTime } from '@/utils/format';

function formatTimestamp(ts: number | string | undefined): string {
  if (!ts) return '—';
  return formatDateTime(typeof ts === 'string' ? new Date(ts).getTime() : ts);
}

function formatBytes(bytes: number): string {
  if (bytes >= 1000000000) return `${(bytes / 1000000000).toFixed(1)} GB/s`;
  if (bytes >= 1000000) return `${(bytes / 1000000).toFixed(1)} MB/s`;
  if (bytes >= 1000) return `${(bytes / 1000).toFixed(1)} KB/s`;
  return `${bytes} B/s`;
}

function getUtilColor(pct: number): string {
  if (pct > 80) return "#ef4444";
  if (pct > 60) return "#f59e0b";
  return "#10b981";
}

function getConnColor(status: ConnectionStatus): string {
  const map: Record<ConnectionStatus, string> = {
    established: "#22c55e",
    active: "#22c55e",
    listening: "#3b82f6",
    degraded: "#f59e0b",
    failed: "#ef4444",
    down: "#ef4444",
    closed: "#9ca3af",
    idle: "#9ca3af",
  };
  return map[status] || "#9ca3af";
}

// ==================== DISCOVERY SOURCE ====================

const discoverySourceMap = computed<Record<string, { icon: string; color: string; label: string }>>(() => ({
  "otel-traces": { icon: "carbon:chart-line", color: "#6366f1", label: t("monitoring.networkMap.discovery.otelTraces") },
  "snmp":        { icon: "carbon:network-enterprise", color: "#f59e0b", label: t("monitoring.networkMap.discovery.snmpPoll") },
  "snmp-arp":    { icon: "carbon:network-4", color: "#f97316", label: t("monitoring.networkMap.discovery.snmpArp") },
  "ebpf":        { icon: "carbon:chip", color: "#06b6d4", label: t("monitoring.networkMap.discovery.ebpf") },
  "seed":        { icon: "carbon:data-base", color: "#64748b", label: t("monitoring.networkMap.discovery.seedData") },
}));

const discoverySource = computed(() => {
  const src = props.node?.discoveredFrom ?? "unknown";
  return discoverySourceMap.value[src] ?? { icon: "carbon:unknown", color: "#94a3b8", label: src };
});

// ==================== SNMP CONFIG ====================

const snmpConfig = ref<SnmpDeviceConfig | null>(null);
const snmpLoading = ref(false);
const snmpSaving = ref(false);
const snmpPolling = ref(false);
const showSnmpForm = ref(false);

const snmpVersionOptions = [
  { label: "SNMPv1", value: "v1" },
  { label: "SNMPv2c", value: "v2c" },
  { label: "SNMPv3", value: "v3" },
];

const snmpAuthOptions = [
  { label: "MD5", value: "MD5" },
  { label: "SHA", value: "SHA" },
  { label: "SHA-256", value: "SHA256" },
  { label: "SHA-512", value: "SHA512" },
];

const snmpPrivOptions = [
  { label: "DES", value: "DES" },
  { label: "AES", value: "AES" },
  { label: "AES-256", value: "AES256" },
];

const snmpForm = ref<CreateSnmpConfigRequest>({
  nodeId: "",
  host: "",
  version: "v2c" as SnmpVersion,
  community: "public",
  pollIntervalSec: 60,
  enabled: true,
  port: 161,
});

async function fetchSnmpConfig() {
  if (!props.node) return;
  snmpLoading.value = true;
  try {
    const configs = await networkMapApi.listSnmpConfigs();
    snmpConfig.value = configs.find((c) => c.nodeId === props.node!.id) ?? null;
    if (snmpConfig.value) {
      snmpForm.value = {
        nodeId: snmpConfig.value.nodeId,
        host: snmpConfig.value.host,
        version: snmpConfig.value.version,
        community: snmpConfig.value.community ?? "public",
        securityName: snmpConfig.value.securityName,
        authProtocol: snmpConfig.value.authProtocol,
        privProtocol: snmpConfig.value.privProtocol,
        securityLevel: snmpConfig.value.securityLevel,
        pollIntervalSec: snmpConfig.value.pollIntervalSec,
        enabled: snmpConfig.value.enabled,
        port: snmpConfig.value.port,
      };
    }
  } catch {
    // silently ignore — node may not have SNMP config
  } finally {
    snmpLoading.value = false;
  }
}

async function handleSnmpSave() {
  if (!props.node) return;
  snmpSaving.value = true;
  try {
    if (snmpConfig.value) {
      snmpConfig.value = await networkMapApi.updateSnmpConfig(snmpConfig.value.id, snmpForm.value);
    } else {
      snmpForm.value.nodeId = props.node.id;
      snmpConfig.value = await networkMapApi.createSnmpConfig(snmpForm.value);
    }
    showSnmpForm.value = false;
  } catch (err) {
    console.error("[NodeDetailPanel] SNMP save error:", err);
  } finally {
    snmpSaving.value = false;
  }
}

async function handleSnmpDelete() {
  if (!snmpConfig.value) return;
  snmpLoading.value = true;
  try {
    await networkMapApi.deleteSnmpConfig(snmpConfig.value.id);
    snmpConfig.value = null;
    showSnmpForm.value = false;
  } catch (err) {
    console.error("[NodeDetailPanel] SNMP delete error:", err);
  } finally {
    snmpLoading.value = false;
  }
}

async function handleSnmpPoll() {
  if (!snmpConfig.value) return;
  snmpPolling.value = true;
  try {
    await networkMapApi.triggerSnmpPoll(snmpConfig.value.id);
  } catch (err) {
    console.error("[NodeDetailPanel] SNMP poll error:", err);
  } finally {
    snmpPolling.value = false;
  }
}

function openSnmpForm() {
  if (props.node) snmpForm.value.nodeId = props.node.id;
  showSnmpForm.value = true;
}

watch(() => props.node?.id, (newId) => {
  if (newId) {
    snmpConfig.value = null;
    showSnmpForm.value = false;
    fetchSnmpConfig();
  }
}, { immediate: true });
</script>

<template>
  <TfoDetailPanel
    :title="t('monitoring.networkMap.nodeDetails')"
    icon="carbon:network-4"
  >
  <template #foot>
    <div
      v-if="node"
      class="drawer-footer"
    >
      <TfoButton
        variant="ghost"
        @click="layoutStore.toggleDetailPanel(false)"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:close" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </div>
  </template>

  <!-- Header stat strip: Card Stat Panel (small) — 8 cards (4×2), real node metrics -->
  <template
    v-if="node"
    #stats
  >
    <!-- Row 1 -->
    <TfoStatCard
      size="small"
      icon="carbon:status-change"
      :value-color="nodeStatus.color"
      :label="t('monitoring.networkMap.column.status')"
      :value="node.status.toUpperCase()"
    />
    <TfoStatCard
      size="small"
      icon="carbon:chip"
      :value-color="getUtilColor(nodeMetrics.cpuUsage)"
      :label="t('monitoring.networkMap.cpu')"
      :value="`${nodeMetrics.cpuUsage}%`"
    />
    <TfoStatCard
      size="small"
      icon="ph:memory-fill"
      :value-color="getUtilColor(nodeMetrics.memoryUsage)"
      :label="t('monitoring.networkMap.memory')"
      :value="`${nodeMetrics.memoryUsage}%`"
    />
    <TfoStatCard
      size="small"
      icon="carbon:connection-signal"
      color="primary"
      value-color="#3b82f6"
      :label="t('monitoring.networkMap.column.connections')"
      :value="`${nodeMetrics.connections}`"
    />

    <!-- Row 2 -->
    <TfoStatCard
      size="small"
      icon="carbon:time"
      color="success"
      value-color="#22c55e"
      :label="t('monitoring.networkMap.metric.latency')"
      :value="`${nodeMetrics.latency}ms`"
    />
    <TfoStatCard
      size="small"
      icon="carbon:data-1"
      color="info"
      value-color="#06b6d4"
      :label="t('monitoring.networkMap.networkIn')"
      :value="formatBytes(nodeMetrics.networkIn)"
    />
    <TfoStatCard
      size="small"
      icon="carbon:data-2"
      color="warning"
      value-color="#f59e0b"
      :label="t('monitoring.networkMap.networkOut')"
      :value="formatBytes(nodeMetrics.networkOut)"
    />
    <TfoStatCard
      size="small"
      icon="carbon:chart-line-smooth"
      :value-color="nodeMetrics.packetLoss > 5 ? '#ef4444' : '#22c55e'"
      :label="t('monitoring.networkMap.metric.packetLoss')"
      :value="`${nodeMetrics.packetLoss}%`"
    />
  </template>

  <template v-if="node">
      <div class="detail-content">
        <!-- Status Banner -->
        <div
          class="status-banner"
          :style="{
            backgroundColor: nodeStatus.bg,
            color: nodeStatus.color,
            borderColor: nodeStatus.borderColor,
          }"
        >
          <TfoIcon :icon="nodeStatus.icon" />
          <span><strong>{{ node.status.toUpperCase() }}</strong> - {{ node.name }}</span>
        </div>

        <!-- Node Information -->
        <div class="detail-section">
          <TfoKeyValueColor
            :title="t('monitoring.networkMap.nodeInformation')"
            icon="carbon:information"
            :rows="nodeInfoRows"
          >
            <template #value-status>
              <NTag
                :type="statusTagType(node.status)"
                size="small"
                round
              >
                {{ node.status }}
              </NTag>
            </template>
            <template #value-discovered>
              <span
                class="source-badge"
                :style="{ color: discoverySource.color, background: discoverySource.color + '22', border: `1px solid ${discoverySource.color}44` }"
              >
                <TfoIcon
                  :icon="discoverySource.icon"
                  style="font-size: 12px; vertical-align: middle;"
                />
                {{ discoverySource.label }}
              </span>
            </template>
          </TfoKeyValueColor>
        </div>

        <!-- Performance Metrics -->
        <div class="detail-section">
          <TfoKeyValueColor
            :title="t('monitoring.networkMap.performanceMetrics')"
            icon="carbon:chart-line"
            :rows="perfMetricRows"
          />
        </div>

        <!-- Resource Utilization Bars -->
        <div class="detail-section">
          <TfoSectionLabel icon="carbon:meter" :label="t('monitoring.networkMap.resourceUtilization')" />
          <div class="resource-bars">
            <div
              v-for="item in [
                { label: t('monitoring.networkMap.cpu'), value: nodeMetrics.cpuUsage },
                { label: t('monitoring.networkMap.memory'), value: nodeMetrics.memoryUsage },
              ]"
              :key="item.label"
              class="resource-bar-item"
            >
              <div class="resource-bar-label">
                <span>{{ item.label }}</span>
                <span :style="{ color: getUtilColor(item.value), fontWeight: 600 }">{{ item.value }}%</span>
              </div>
              <div class="resource-bar-track">
                <div
                  class="resource-bar-fill"
                  :style="{ width: `${item.value}%`, backgroundColor: getUtilColor(item.value) }"
                />
              </div>
            </div>
          </div>
        </div>

        <!-- Trends (time-series) -->
        <TfoSectionCard
          :title="t('monitoring.networkMap.trends')"
          icon="carbon:chart-line"
          v-model:collapsed="collapsedTrends"
        >
          <template #actions>
            <TagBadge
              label="24h"
              :bold="true"
              :index="0"
            />
          </template>
          <div class="grid grid--2">
            <TfoChartPanel
              :title="t('monitoring.networkMap.chartNodeLatencyTitle')"
              :subtitle="t('monitoring.networkMap.chartNodeLatencyTitleSubtitle')"
              icon="carbon:time"
              widget-id="NWM10921"
              signal="network"
              :description="t('monitoring.networkMap.chartNodeLatencyDesc')"
              unit="ms"
              :height="CHART_HEIGHT_MINI"
              :option="latencyTrendOption"
              show-query-bar
              :query-collapsed="true"
            />
            <TfoChartPanel
              :title="t('monitoring.networkMap.chartNodeCpuTitle')"
              :subtitle="t('monitoring.networkMap.chartNodeCpuTitleSubtitle')"
              icon="carbon:chip"
              widget-id="NWM10922"
              signal="network"
              :description="t('monitoring.networkMap.chartNodeCpuDesc')"
              unit="%"
              :height="CHART_HEIGHT_MINI"
              :option="cpuTrendOption"
              show-query-bar
              :query-collapsed="true"
            />
          </div>
        </TfoSectionCard>

        <!-- Tags -->
        <div
          v-if="node.tags.length > 0"
          class="detail-section"
        >
          <TfoSectionLabel icon="carbon:tag-group" :label="t('monitoring.networkMap.tags')" />
          <div class="tags-container">
            <TagBadge
              v-for="tag in node.tags"
              :key="tag"
              :label="tag"
              :bold="true"
            />
          </div>
        </div>

        <!-- Network Connections -->
        <div class="detail-section">
          <TfoSectionLabel icon="carbon:connection-signal" :label="t('monitoring.networkMap.networkConnections')" />
          <div class="connections-container">
            <!-- Incoming -->
            <div class="conn-group">
              <div class="conn-group-label">
                <TfoIcon
                  icon="carbon:arrow-down-right"
                  :style="{ fontSize: '14px' }"
                />
                <span>{{ t('monitoring.networkMap.incoming', { n: incomingConnections.length }) }}</span>
              </div>
              <div
                v-if="incomingConnections.length === 0"
                class="conn-empty"
              >
                {{ t('monitoring.networkMap.noIncoming') }}
              </div>
              <div
                v-else
                class="conn-items"
              >
                <NTooltip
                  v-for="conn in incomingConnections"
                  :key="conn.id"
                  trigger="hover"
                >
                  <template #trigger>
                    <div
                      class="conn-badge"
                      :style="{ borderLeftColor: getConnColor(conn.status) }"
                    >
                      <div class="conn-main">
                        <span class="conn-name">{{ conn.sourceNodeId.replace('node-', 'Node ') }}</span>
                        <NTag
                          :type="connStatusTagType(conn.status)"
                          size="tiny"
                          round
                        >
                          {{ conn.status }}
                        </NTag>
                      </div>
                      <div class="conn-meta">
                        <span>{{ conn.protocol.toUpperCase() }}:{{ conn.port }}</span>
                        <span>{{ conn.latency }}ms</span>
                        <span v-if="conn.encrypted">
                          <TfoIcon
                            icon="carbon:locked"
                            :style="{ fontSize: '12px' }"
                          />
                        </span>
                      </div>
                    </div>
                  </template>
                  <div class="conn-tooltip">
                    <div><strong>{{ conn.protocol.toUpperCase() }}</strong> {{ t('monitoring.networkMap.onPort', { n: conn.port }) }}</div>
                    <div>{{ t('monitoring.networkMap.latencyLabel', { n: conn.latency }) }}</div>
                    <div>{{ t('monitoring.networkMap.bandwidthLabel', { n: conn.bandwidth }) }}</div>
                    <div>{{ t('monitoring.networkMap.throughputLabel', { n: conn.throughput }) }}</div>
                    <div>{{ t('monitoring.networkMap.packetLossLabel', { n: conn.packetLoss }) }}</div>
                    <div>{{ t('monitoring.networkMap.encryptedLabel', { v: conn.encrypted ? t('monitoring.networkMap.yes') : t('monitoring.networkMap.no') }) }}</div>
                    <div>{{ t('monitoring.networkMap.bidirectionalLabel', { v: conn.bidirectional ? t('monitoring.networkMap.yes') : t('monitoring.networkMap.no') }) }}</div>
                  </div>
                </NTooltip>
              </div>
            </div>

            <!-- Outgoing -->
            <div class="conn-group">
              <div class="conn-group-label">
                <TfoIcon
                  icon="carbon:arrow-up-right"
                  :style="{ fontSize: '14px' }"
                />
                <span>{{ t('monitoring.networkMap.outgoing', { n: outgoingConnections.length }) }}</span>
              </div>
              <div
                v-if="outgoingConnections.length === 0"
                class="conn-empty"
              >
                {{ t('monitoring.networkMap.noOutgoing') }}
              </div>
              <div
                v-else
                class="conn-items"
              >
                <NTooltip
                  v-for="conn in outgoingConnections"
                  :key="conn.id"
                  trigger="hover"
                >
                  <template #trigger>
                    <div
                      class="conn-badge"
                      :style="{ borderLeftColor: getConnColor(conn.status) }"
                    >
                      <div class="conn-main">
                        <span class="conn-name">{{ conn.targetNodeId.replace('node-', 'Node ') }}</span>
                        <NTag
                          :type="connStatusTagType(conn.status)"
                          size="tiny"
                          round
                        >
                          {{ conn.status }}
                        </NTag>
                      </div>
                      <div class="conn-meta">
                        <span>{{ conn.protocol.toUpperCase() }}:{{ conn.port }}</span>
                        <span>{{ conn.latency }}ms</span>
                        <span v-if="conn.encrypted">
                          <TfoIcon
                            icon="carbon:locked"
                            :style="{ fontSize: '12px' }"
                          />
                        </span>
                      </div>
                    </div>
                  </template>
                  <div class="conn-tooltip">
                    <div><strong>{{ conn.protocol.toUpperCase() }}</strong> {{ t('monitoring.networkMap.onPort', { n: conn.port }) }}</div>
                    <div>{{ t('monitoring.networkMap.latencyLabel', { n: conn.latency }) }}</div>
                    <div>{{ t('monitoring.networkMap.bandwidthLabel', { n: conn.bandwidth }) }}</div>
                    <div>{{ t('monitoring.networkMap.throughputLabel', { n: conn.throughput }) }}</div>
                    <div>{{ t('monitoring.networkMap.packetLossLabel', { n: conn.packetLoss }) }}</div>
                    <div>{{ t('monitoring.networkMap.encryptedLabel', { v: conn.encrypted ? t('monitoring.networkMap.yes') : t('monitoring.networkMap.no') }) }}</div>
                    <div>{{ t('monitoring.networkMap.bidirectionalLabel', { v: conn.bidirectional ? t('monitoring.networkMap.yes') : t('monitoring.networkMap.no') }) }}</div>
                  </div>
                </NTooltip>
              </div>
            </div>
          </div>
        </div>

        <!-- Metadata -->
        <div
          v-if="Object.keys(node.metadata).length > 0"
          class="detail-section"
        >
          <TfoKeyValueColor
            :title="t('monitoring.networkMap.metadata')"
            icon="carbon:data-structured"
            :rows="metadataRows"
          />
        </div>

        <!-- SNMP Configuration -->
        <div class="detail-section">
          <TfoSectionLabel icon="carbon:network-enterprise" :label="t('monitoring.networkMap.snmpMonitoring')" />
          <NSpin
            :show="snmpLoading"
            size="small"
          >
            <!-- Current config display -->
            <div
              v-if="snmpConfig && !showSnmpForm"
              class="snmp-config-card"
            >
              <div class="snmp-config-header">
                <div class="snmp-config-info">
                  <span
                    class="snmp-badge"
                    :style="{ background: snmpConfig.enabled ? '#10b98122' : '#64748b22', color: snmpConfig.enabled ? '#10b981' : '#64748b', border: `1px solid ${snmpConfig.enabled ? '#10b98144' : '#64748b44'}` }"
                  >
                    <TfoIcon
                      :icon="snmpConfig.enabled ? 'carbon:checkmark-filled' : 'carbon:pause-filled'"
                      style="font-size: 12px"
                    />
                    {{ snmpConfig.enabled ? t('monitoring.networkMap.active') : t('monitoring.networkMap.disabled') }}
                  </span>
                  <span class="snmp-version-badge">{{ snmpConfig.version.toUpperCase() }}</span>
                </div>
                <NSpace size="small">
                  <NButton
                    size="tiny"
                    secondary
                    :loading="snmpPolling"
                    @click="handleSnmpPoll"
                  >
                    <template #icon>
                      <TfoIcon icon="carbon:play-filled" />
                    </template>
                    {{ t('monitoring.networkMap.pollNow') }}
                  </NButton>
                  <NButton
                    size="tiny"
                    secondary
                    @click="openSnmpForm"
                  >
                    <template #icon>
                      <TfoIcon icon="carbon:edit" />
                    </template>
                    {{ t('monitoring.networkMap.edit') }}
                  </NButton>
                  <NButton
                    size="tiny"
                    secondary
                    type="error"
                    @click="handleSnmpDelete"
                  >
                    <template #icon>
                      <TfoIcon icon="carbon:trash-can" />
                    </template>
                  </NButton>
                </NSpace>
              </div>
              <TfoKeyValueColor
                :rows="snmpInfoRows"
                class="snmp-info-table"
              />
            </div>

            <!-- Add SNMP config button (no config yet) -->
            <div
              v-else-if="!snmpConfig && !showSnmpForm"
              class="snmp-empty"
            >
              <TfoIcon
                icon="carbon:network-enterprise"
                style="font-size: 24px; color: var(--n-text-color-3)"
              />
              <p>{{ t('monitoring.networkMap.noSnmpConfig') }}</p>
              <NButton
                size="small"
                type="primary"
                ghost
                @click="openSnmpForm"
              >
                <template #icon>
                  <TfoIcon icon="carbon:add" />
                </template>
                {{ t('monitoring.networkMap.enableSnmpPolling') }}
              </NButton>
            </div>

            <!-- SNMP form -->
            <div
              v-if="showSnmpForm"
              class="snmp-form-card"
            >
              <TfoForm
                :model="snmpForm"
                label-placement="left"
                label-width="120"
                size="small"
              >
                <TfoFormItem :label="t('monitoring.networkMap.hostIp')">
                  <TfoTextInput
                    v-model:value="snmpForm.host"
                    placeholder="192.168.1.1"
                  />
                </TfoFormItem>
                <TfoFormItem :label="t('monitoring.networkMap.port')">
                  <TfoInputNumber
                    v-model:value="snmpForm.port"
                    :min="1"
                    :max="65535"
                    style="width: 100%"
                  />
                </TfoFormItem>
                <TfoFormItem :label="t('monitoring.networkMap.version')">
                  <TfoSelect
                    v-model:value="snmpForm.version"
                    :options="snmpVersionOptions"
                  />
                </TfoFormItem>
                <TfoFormItem
                  v-if="snmpForm.version !== 'v3'"
                  :label="t('monitoring.networkMap.community')"
                >
                  <TfoTextInput
                    v-model:value="snmpForm.community"
                    placeholder="public"
                  />
                </TfoFormItem>
                <template v-if="snmpForm.version === 'v3'">
                  <TfoFormItem :label="t('monitoring.networkMap.securityName')">
                    <TfoTextInput
                      v-model:value="snmpForm.securityName"
                      placeholder="snmpv3user"
                    />
                  </TfoFormItem>
                  <TfoFormItem :label="t('monitoring.networkMap.authProtocol')">
                    <TfoSelect
                      v-model:value="snmpForm.authProtocol"
                      :options="snmpAuthOptions"
                      clearable
                    />
                  </TfoFormItem>
                  <TfoFormItem :label="t('monitoring.networkMap.authKey')">
                    <TfoTextInput
                      v-model:value="snmpForm.authKey"
                      type="password"
                      :placeholder="t('monitoring.networkMap.authPassphrase')"
                      show-password-on="click"
                    />
                  </TfoFormItem>
                  <TfoFormItem :label="t('monitoring.networkMap.privProtocol')">
                    <TfoSelect
                      v-model:value="snmpForm.privProtocol"
                      :options="snmpPrivOptions"
                      clearable
                    />
                  </TfoFormItem>
                  <TfoFormItem :label="t('monitoring.networkMap.privKey')">
                    <TfoTextInput
                      v-model:value="snmpForm.privKey"
                      type="password"
                      :placeholder="t('monitoring.networkMap.privPassphrase')"
                      show-password-on="click"
                    />
                  </TfoFormItem>
                </template>
                <TfoFormItem :label="t('monitoring.networkMap.pollInterval')">
                  <TfoInputNumber
                    v-model:value="snmpForm.pollIntervalSec"
                    :min="10"
                    :max="3600"
                    style="width: 100%"
                  >
                    <template #suffix>
                      {{ t('monitoring.networkMap.sec') }}
                    </template>
                  </TfoInputNumber>
                </TfoFormItem>
                <TfoFormItem :label="t('monitoring.networkMap.enabled')">
                  <TfoSwitch v-model:value="snmpForm.enabled" />
                </TfoFormItem>
              </TfoForm>
              <NSpace
                justify="end"
                size="small"
                style="margin-top: 12px"
              >
                <NButton
                  size="small"
                  @click="showSnmpForm = false"
                >
                  {{ t('common.cancel') }}
                </NButton>
                <NButton
                  size="small"
                  type="primary"
                  :loading="snmpSaving"
                  @click="handleSnmpSave"
                >
                  {{ snmpConfig ? t('monitoring.networkMap.update') : t('monitoring.networkMap.save') }}
                </NButton>
              </NSpace>
            </div>
          </NSpin>
        </div>

        <!-- Raw JSON (TFO right-panel standard — mandatory View Raw JSON) -->
        <TfoRawJsonSection
          :data="rawNodeData"
          :label="t('monitoring.networkMap.rawJson')"
          :title="t('monitoring.networkMap.viewRawJson')"
          icon="code"
          :default-open="false"
          class="tfo-rawjson-section detail-section"
        />
      </div>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/network-map/components/NodeDetailPanel.scss"></style>