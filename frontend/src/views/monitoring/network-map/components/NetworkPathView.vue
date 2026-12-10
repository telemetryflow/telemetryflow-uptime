<script setup lang="ts">
import { h, ref, computed, onMounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  NButton,
  NButtonGroup,
  NTag,
  NInput,
  NSpin,
  NTabs,
  NTabPane,
  NTooltip,
} from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import { networkMapApi } from "@/api/network-map";
import type {
  NetworkPathRecord,
  NetworkHop,
  HopStatus,
} from "@/api/network-map";
import { useAppStore } from "@/store";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";

const { t } = useI18n();
const appStore = useAppStore();
const isDark = computed(() => appStore.theme === "dark");

// ── State ────────────────────────────────────────────────────────────────
const loading = ref(false);
const paths = ref<NetworkPathRecord[]>([]);
const selectedPath = ref<NetworkPathRecord | null>(null);
const selectedHop = ref<NetworkHop | null>(null);
const searchNodes = ref("");
const metricTab = ref("e2e");
// Data source toggle (Infrastructure vs K8S paths)
const dataSource = ref<"infra" | "k8s">("infra");

const filteredPaths = computed(() => {
  let p = paths.value;
  if (searchNodes.value) {
    const q = searchNodes.value.toLowerCase();
    p = p.filter(
      (path) =>
        path.sourceLabel.toLowerCase().includes(q) ||
        path.destinationLabel.toLowerCase().includes(q),
    );
  }
  if (dataSource.value === "k8s") {
    // K8S paths: filter to paths with pod/service names or k8s tags
    p = p.filter(
      (path) =>
        path.sourceLabel.includes("pod-") ||
        path.sourceLabel.includes("svc-") ||
        path.destinationLabel.includes("pod-") ||
        path.destinationLabel.includes("svc-") ||
        (path.hops || []).some(
          (h: NetworkHop) =>
            h.tags?.["kubernetes.io/name"] || h.tags?.["k8s.pod"],
        ),
    );
  }
  return p;
});

// ── Hop layout constants ──────────────────────────────────────────────────
const BOX_W = 164;
const BOX_H = 82;
const ARROW_W = 72;
const SVG_PAD = 32;
const SVG_H = 200;
const BOX_Y = (SVG_H - BOX_H) / 2; // 59

const svgWidth = computed(() => {
  const n = selectedPath.value?.hops.length ?? 0;
  return n * BOX_W + (n - 1) * ARROW_W + SVG_PAD * 2;
});

// ── Helpers ───────────────────────────────────────────────────────────────
function hopX(index: number): number {
  return SVG_PAD + index * (BOX_W + ARROW_W);
}

function hopColor(hop: NetworkHop): string {
  if (hop.status === "failed") return "#ef4444";
  if (hop.status === "timeout") return "#9ca3af";
  if (hop.status === "unreachable") return "#f59e0b";
  if (hop.packetLoss > 5) return "#f59e0b";
  return "#10b981";
}

function hopBorderColor(hop: NetworkHop): string {
  if (hop.status === "failed") return "#ef4444";
  if (hop.status === "timeout") return "#9ca3af";
  if (hop.status === "unreachable") return "#f59e0b";
  if (hop.type === "destination") return "#10b981";
  return isDark.value ? "rgba(148,163,184,0.3)" : "rgba(100,116,139,0.25)";
}

function hopBg(hop: NetworkHop): string {
  if (hop.type === "destination" && hop.status === "reachable")
    return isDark.value ? "rgba(16,185,129,0.15)" : "rgba(16,185,129,0.08)";
  if (hop.status === "failed")
    return isDark.value ? "rgba(239,68,68,0.1)" : "rgba(239,68,68,0.05)";
  if (hop.status === "timeout")
    return isDark.value ? "rgba(156,163,175,0.1)" : "rgba(156,163,175,0.05)";
  return isDark.value ? "rgba(30,41,59,0.9)" : "rgba(255,255,255,0.95)";
}

function edgeColor(rtt: number): string {
  if (rtt <= 0) return "#9ca3af";
  const p = selectedPath.value;
  if (!p) return "#10b981";
  const range = p.latencyMax - p.latencyMin || 1;
  const t = Math.min((rtt - p.latencyMin) / range, 1);
  if (t < 0.33) return "#10b981";
  if (t < 0.66) return "#f59e0b";
  return "#ef4444";
}

function edgeLabel(fromIndex: number): string {
  const hops = selectedPath.value?.hops ?? [];
  const hop = hops[fromIndex + 1];
  if (!hop || hop.rtt <= 0) return "—";
  return `${hop.rtt}ms`;
}

function hopIcon(hop: NetworkHop): string {
  if (hop.type === "source") return "carbon:radio-button";
  if (hop.type === "destination") return "carbon:location-filled";
  if (hop.status === "timeout" || hop.status === "unknown")
    return "carbon:help";
  return "carbon:network-4";
}

function hopStatusTag(status: HopStatus): {
  type: "success" | "warning" | "error" | "default";
  label: string;
} {
  if (status === "reachable") return { type: "success", label: "REACHABLE" };
  if (status === "unreachable")
    return { type: "warning", label: "UNREACHABLE" };
  if (status === "failed") return { type: "error", label: "FAILED" };
  if (status === "timeout") return { type: "default", label: "TIMEOUT" };
  return { type: "default", label: "UNKNOWN" };
}

// ── Timeline ──────────────────────────────────────────────────────────────
function timelineBlockColor(
  latency: number,
  reachable: boolean,
  path: NetworkPathRecord,
): string {
  if (!reachable) return isDark.value ? "#374151" : "#d1d5db";
  const range = path.latencyMax - path.latencyMin || 1;
  const t = Math.min((latency - path.latencyMin) / range, 1);
  if (t < 0.33) return "#10b981";
  if (t < 0.66) return "#f59e0b";
  return "#ef4444";
}

function formatTs(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

// ── E2E Metrics ───────────────────────────────────────────────────────────
const e2eMetrics = computed(() => {
  if (!selectedPath.value) return null;
  const tl = selectedPath.value.timeline;
  const reachable = tl.filter((p) => p.reachable);
  const avgLat = reachable.length
    ? reachable.reduce((s, p) => s + p.latency, 0) / reachable.length
    : 0;
  const maxLat = Math.max(...tl.map((p) => p.latency));
  const minLat = Math.min(...reachable.map((p) => p.latency));
  const unreachablePct = ((tl.length - reachable.length) / tl.length) * 100;
  return {
    avgLat: avgLat.toFixed(1),
    maxLat: maxLat.toFixed(1),
    minLat: minLat.toFixed(1),
    unreachablePct: unreachablePct.toFixed(1),
  };
});

const hopLatencyRows = computed(() => {
  if (!selectedPath.value) return [];
  return selectedPath.value.hops
    .filter((h) => h.type !== "source")
    .map((h) => ({
      hop: h,
      label: `Hop ${h.index}: ${h.label}`,
      rtt: h.rtt,
      packetLoss: h.packetLoss,
    }));
});

type HopLatencyRow = {
  hop: NetworkHop;
  label: string;
  rtt: number;
  packetLoss: number;
};

const hopLatencyColumns = computed<DataTableColumns<HopLatencyRow>>(() => [
  {
    title: t("monitoring.networkMap.hop"),
    subtitle: t("monitoring.networkMap.hopColumnSub.hop"),
    key: "hop",
    render: (row) =>
      h(
        "code",
        row.hop.hostname === "Unknown" ? row.hop.ipAddress : row.hop.hostname,
      ),
  },
  {
    title: t("monitoring.networkMap.rtt"),
    subtitle: t("monitoring.networkMap.hopColumnSub.rtt"),
    key: "rtt",
    align: "right",
    render: (row) =>
      h(
        "span",
        { style: { color: edgeColor(row.rtt), fontWeight: 600 } },
        row.rtt > 0 ? `${row.rtt}ms` : "—",
      ),
  },
  {
    title: t("monitoring.networkMap.metric.packetLoss"),
    subtitle: t("monitoring.networkMap.hopColumnSub.packetLoss"),
    key: "packetLoss",
    align: "right",
    render: (row) =>
      h(
        "span",
        {
          style: {
            color: row.packetLoss > 0 ? "#ef4444" : "#10b981",
            fontWeight: 600,
          },
        },
        `${row.packetLoss}%`,
      ),
  },
  {
    title: t("monitoring.networkMap.column.status"),
    subtitle: t("monitoring.networkMap.hopColumnSub.status"),
    key: "status",
    align: "center",
    render: (row) =>
      h(
        NTag,
        { type: hopStatusTag(row.hop.status).type, size: "tiny", bordered: false },
        () => row.hop.status,
      ),
  },
]);

// ── Load ──────────────────────────────────────────────────────────────────
async function load() {
  loading.value = true;
  try {
    paths.value = await networkMapApi.getPaths();
  } catch (e) {
    console.error("[NetworkPathView] load error:", e);
  } finally {
    loading.value = false;
  }
}

function selectPath(path: NetworkPathRecord) {
  selectedPath.value = path;
  selectedHop.value = path.hops[path.hops.length - 1] ?? null;
}

function backToList() {
  selectedPath.value = null;
  selectedHop.value = null;
}

onMounted(load);
</script>

<template>
  <div class="path-view">
    <n-spin :show="loading">
      <!-- ─── PATH LIST (no path selected) ─────────────────────────────── -->
      <div
        v-if="!selectedPath"
        class="path-list"
      >
        <!-- Data Source & Controls -->
        <div class="path-datasource-section">
          <div class="path-datasource-header">
            <div class="path-datasource-title">
              <TfoIcon
                icon="carbon:analytics"
                class="path-datasource-icon"
              />
              <span>{{ t('monitoring.networkMap.dataSource') }}</span>
            </div>
            <div class="path-datasource-actions">
              <n-button-group size="small">
                <n-button
                  :type="dataSource === 'infra' ? 'primary' : 'default'"
                  @click="dataSource = 'infra'"
                >
                  <template #icon>
                    <TfoIcon icon="carbon:bare-metal-server" />
                  </template>
                  {{ t('monitoring.networkMap.infrastructure') }}
                </n-button>
                <n-button
                  :type="dataSource === 'k8s' ? 'primary' : 'default'"
                  @click="dataSource = 'k8s'"
                >
                  <template #icon>
                    <TfoIcon icon="carbon:kubernetes" />
                  </template>
                  {{ t('monitoring.networkMap.kubernetes') }}
                </n-button>
              </n-button-group>
              <n-input
                v-model:value="searchNodes"
                :placeholder="dataSource === 'k8s' ? t('monitoring.networkMap.searchPodsServices') : t('monitoring.networkMap.searchSourceDestination')"
                size="small"
                clearable
                style="width: 280px"
              >
                <template #prefix>
                  <TfoIcon
                    icon="carbon:search"
                    style="font-size: 13px"
                  />
                </template>
              </n-input>
              <n-button
                size="small"
                ghost
                :loading="loading"
                @click="load"
              >
                <template #icon>
                  <TfoIcon icon="carbon:renew" />
                </template>
              </n-button>
            </div>
          </div>
        </div>

        <div class="path-cards">
          <div
            v-for="path in filteredPaths"
            :key="path.id"
            class="path-card"
            @click="selectPath(path)"
          >
            <div class="path-card-route">
              <code class="path-card-node path-card-node--src">{{
                path.sourceLabel
              }}</code>
              <TfoIcon
                icon="carbon:arrow-right"
                class="path-card-arrow"
              />
              <code class="path-card-node">{{ path.destinationLabel }}</code>
            </div>
            <div class="path-card-meta">
              <span class="path-card-hops">
                <TfoIcon
                  icon="carbon:network-4"
                  style="font-size: 12px"
                />
                {{ t('monitoring.networkMap.hopsCount', { n: path.hops.length }) }}
              </span>
              <span class="path-card-latency">
                <TfoIcon
                  icon="carbon:time"
                  style="font-size: 12px"
                />
                {{ path.latencyMin }}–{{ path.latencyMax }}ms
              </span>
              <n-tag
                :type="
                  path.hops.some(
                    (h) => h.status === 'failed' || h.status === 'timeout',
                  )
                    ? 'warning'
                    : 'success'
                "
                size="small"
                :bordered="false"
              >
                {{
                  path.hops.some(
                    (h) => h.status === "failed" || h.status === "timeout",
                  )
                    ? t('monitoring.networkMap.issues')
                    : t('monitoring.networkMap.ok')
                }}
              </n-tag>
            </div>
            <!-- Mini timeline preview -->
            <div class="path-card-timeline">
              <div
                v-for="(pt, i) in path.timeline.slice(-24)"
                :key="i"
                class="timeline-mini-block"
                :style="{
                  background: timelineBlockColor(
                    pt.latency,
                    pt.reachable,
                    path,
                  ),
                }"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- ─── HOP DIAGRAM (path selected) ──────────────────────────────── -->
      <div
        v-else
        class="path-detail"
      >
        <!-- Nav bar -->
        <div class="path-nav">
          <n-button
            size="small"
            style="flex-shrink: 0"
            @click="backToList"
          >
            <template #icon>
              <TfoIcon icon="carbon:arrow-left" />
            </template>
            {{ t('monitoring.networkMap.backToList') }}
          </n-button>
          <div class="path-breadcrumb">
            <code>{{ selectedPath.sourceLabel }}</code>
            <TfoIcon
              icon="carbon:arrow-right"
              style="flex-shrink: 0; color: var(--n-text-color-3)"
            />
            <code>{{ selectedPath.destinationLabel }}</code>
          </div>
          <n-input
            v-model:value="searchNodes"
            :placeholder="t('monitoring.networkMap.searchNodes')"
            size="small"
            clearable
            style="width: 200px; margin-left: auto; flex-shrink: 0"
          >
            <template #prefix>
              <TfoIcon
                icon="carbon:search"
                style="font-size: 13px"
              />
            </template>
          </n-input>
        </div>

        <!-- Latency range legend -->
        <div class="latency-legend">
          <div class="legend-left">
            <div class="legend-box-wrap">
              <span class="legend-label">{{ t('monitoring.networkMap.legend.title') }}</span>
              <n-button
                size="tiny"
                circle
                quaternary
              >
                <template #icon>
                  <TfoIcon icon="carbon:add" />
                </template>
              </n-button>
            </div>
          </div>
          <div class="legend-right">
            <span class="legend-label">{{ t('monitoring.networkMap.colorEdgesByLatency') }}</span>
            <span class="legend-val">{{ selectedPath.latencyMin }} ms</span>
            <div class="latency-gradient-bar" />
            <span class="legend-val">{{ selectedPath.latencyMax }} ms</span>
          </div>
        </div>

        <!-- SVG Hop Diagram -->
        <div class="hop-diagram-container">
          <div class="hop-diagram-scroll">
            <svg
              :width="svgWidth"
              :height="SVG_H"
              :viewBox="`0 0 ${svgWidth} ${SVG_H}`"
              class="hop-svg"
            >
              <defs>
                <marker
                  id="arrowhead"
                  markerWidth="8"
                  markerHeight="6"
                  refX="7"
                  refY="3"
                  orient="auto"
                >
                  <polygon
                    points="0 0, 8 3, 0 6"
                    :fill="
                      isDark ? 'rgba(148,163,184,0.6)' : 'rgba(100,116,139,0.5)'
                    "
                  />
                </marker>
              </defs>

              <!-- Edges (drawn behind boxes) -->
              <template
                v-for="(hop, i) in selectedPath.hops"
                :key="`edge-${i}`"
              >
                <template v-if="i < selectedPath.hops.length - 1">
                  <!-- Arrow line -->
                  <line
                    :x1="hopX(i) + BOX_W"
                    :y1="BOX_Y + BOX_H / 2"
                    :x2="hopX(i + 1) - 2"
                    :y2="BOX_Y + BOX_H / 2"
                    :stroke="edgeColor(selectedPath.hops[i + 1].rtt)"
                    stroke-width="2.5"
                    stroke-linecap="round"
                    :stroke-dasharray="
                      selectedPath.hops[i + 1].status === 'timeout'
                        ? '6 4'
                        : 'none'
                    "
                    marker-end="url(#arrowhead)"
                  />
                  <!-- Edge latency label -->
                  <text
                    :x="hopX(i) + BOX_W + ARROW_W / 2"
                    :y="BOX_Y + BOX_H / 2 - 8"
                    text-anchor="middle"
                    :fill="
                      isDark ? 'rgba(203,213,225,0.8)' : 'rgba(71,85,105,0.9)'
                    "
                    font-size="11"
                    font-weight="600"
                  >
                    {{ edgeLabel(i) }}
                  </text>
                </template>
              </template>

              <!-- Hop Boxes (foreignObject for rich HTML content) -->
              <template
                v-for="(hop, i) in selectedPath.hops"
                :key="`hop-${i}`"
              >
                <!-- Box shadow / selection ring -->
                <rect
                  v-if="selectedHop?.id === hop.id"
                  :x="hopX(i) - 3"
                  :y="BOX_Y - 3"
                  :width="BOX_W + 6"
                  :height="BOX_H + 6"
                  rx="11"
                  :fill="'none'"
                  :stroke="isDark ? '#60a5fa' : '#3b82f6'"
                  stroke-width="2"
                  opacity="0.7"
                />
                <rect
                  :x="hopX(i)"
                  :y="BOX_Y"
                  :width="BOX_W"
                  :height="BOX_H"
                  rx="8"
                  :fill="hopBg(hop)"
                  :stroke="hopBorderColor(hop)"
                  stroke-width="1.5"
                  style="cursor: pointer"
                  @click="selectedHop = hop"
                />
                <!-- Hop type label (source / dest badge) -->
                <text
                  v-if="hop.type === 'source' || hop.type === 'destination'"
                  :x="hopX(i) + BOX_W / 2"
                  :y="BOX_Y + 15"
                  text-anchor="middle"
                  :fill="
                    hop.type === 'destination'
                      ? '#10b981'
                      : isDark
                        ? '#94a3b8'
                        : '#64748b'
                  "
                  font-size="9"
                  font-weight="700"
                  text-transform="uppercase"
                  style="text-transform: uppercase; letter-spacing: 0.08em"
                >
                  {{ hop.type === "source" ? t('monitoring.networkMap.sourceBadge') : t('monitoring.networkMap.destinationBadge') }}
                </text>
                <!-- Hop name -->
                <text
                  :x="hopX(i) + BOX_W / 2"
                  :y="
                    hop.type === 'source' || hop.type === 'destination'
                      ? BOX_Y + 31
                      : BOX_Y + 22
                  "
                  text-anchor="middle"
                  :fill="isDark ? '#e2e8f0' : '#1e293b'"
                  font-size="11.5"
                  font-weight="600"
                >
                  <tspan>
                    {{
                      hop.label.length > 16
                        ? hop.label.slice(0, 15) + "…"
                        : hop.label
                    }}
                  </tspan>
                </text>
                <!-- IP -->
                <text
                  :x="hopX(i) + BOX_W / 2"
                  :y="
                    hop.type === 'source' || hop.type === 'destination'
                      ? BOX_Y + 46
                      : BOX_Y + 37
                  "
                  text-anchor="middle"
                  :fill="
                    isDark ? 'rgba(148,163,184,0.8)' : 'rgba(100,116,139,0.8)'
                  "
                  font-size="10"
                  font-family="monospace"
                >
                  {{ hop.ipAddress }}
                </text>
                <!-- RTT / STATUS -->
                <text
                  :x="hopX(i) + BOX_W / 2"
                  :y="
                    hop.type === 'source' || hop.type === 'destination'
                      ? BOX_Y + 62
                      : BOX_Y + 53
                  "
                  text-anchor="middle"
                  :fill="hopColor(hop)"
                  font-size="11"
                  font-weight="700"
                >
                  {{
                    hop.status === "timeout"
                      ? "TIMEOUT"
                      : hop.rtt > 0
                        ? `${hop.rtt} ms`
                        : "—"
                  }}
                </text>
                <!-- Packet loss badge -->
                <text
                  v-if="hop.packetLoss > 0"
                  :x="hopX(i) + BOX_W / 2"
                  :y="
                    hop.type === 'source' || hop.type === 'destination'
                      ? BOX_Y + 75
                      : BOX_Y + 67
                  "
                  text-anchor="middle"
                  fill="#ef4444"
                  font-size="9.5"
                  font-weight="600"
                >
                  {{ t('monitoring.networkMap.pktLoss', { n: hop.packetLoss }) }}
                </text>
              </template>
            </svg>
          </div>
        </div>

        <!-- Timeline -->
        <div class="timeline-section">
          <div class="timeline-row">
            <span class="timeline-row-label">{{ t('monitoring.networkMap.metric.latency') }}</span>
            <div class="timeline-blocks">
              <n-tooltip
                v-for="(pt, i) in selectedPath.timeline"
                :key="i"
                trigger="hover"
                :delay="100"
              >
                <template #trigger>
                  <div
                    class="timeline-block"
                    :style="{
                      background: timelineBlockColor(
                        pt.latency,
                        pt.reachable,
                        selectedPath,
                      ),
                    }"
                  />
                </template>
                <div style="font-size: 12px; line-height: 1.6">
                  <div>{{ formatTs(pt.timestamp) }}</div>
                  <div>{{ t('monitoring.networkMap.latencyValue', { n: pt.latency.toFixed(1) }) }}</div>
                </div>
              </n-tooltip>
            </div>
          </div>
          <div class="timeline-row">
            <span class="timeline-row-label">{{ t('monitoring.networkMap.reachability') }}</span>
            <div class="timeline-blocks">
              <div
                v-for="(pt, i) in selectedPath.timeline"
                :key="i"
                class="timeline-block"
                :style="{
                  background: pt.reachable
                    ? '#10b981'
                    : isDark
                      ? '#374151'
                      : '#d1d5db',
                }"
              />
            </div>
          </div>
          <!-- Time axis labels -->
          <div class="timeline-axis">
            <span>{{
              formatTs(selectedPath.timeline[0]?.timestamp ?? Date.now())
            }}</span>
            <span>{{
              formatTs(
                selectedPath.timeline[
                  Math.floor(selectedPath.timeline.length / 2)
                ]?.timestamp ?? Date.now(),
              )
            }}</span>
            <span>{{
              formatTs(
                selectedPath.timeline[selectedPath.timeline.length - 1]
                  ?.timestamp ?? Date.now(),
              )
            }}</span>
          </div>
        </div>

        <!-- Selected Hop Detail -->
        <div
          v-if="selectedHop"
          class="hop-detail"
        >
          <div class="hop-detail-nav">
            <n-button
              size="tiny"
              circle
              :disabled="selectedPath.hops[0].id === selectedHop.id"
              @click="
                () => {
                  const idx = selectedPath!.hops.findIndex(
                    (h) => h.id === selectedHop!.id,
                  );
                  if (idx > 0) selectedHop = selectedPath!.hops[idx - 1];
                }
              "
            >
              <template #icon>
                <TfoIcon icon="carbon:chevron-left" />
              </template>
            </n-button>
            <n-button
              size="tiny"
              circle
              :disabled="
                selectedPath.hops[selectedPath.hops.length - 1].id ===
                  selectedHop.id
              "
              @click="
                () => {
                  const idx = selectedPath!.hops.findIndex(
                    (h) => h.id === selectedHop!.id,
                  );
                  if (idx < selectedPath!.hops.length - 1)
                    selectedHop = selectedPath!.hops[idx + 1];
                }
              "
            >
              <template #icon>
                <TfoIcon icon="carbon:chevron-right" />
              </template>
            </n-button>
            <span class="hop-detail-name">
              <TfoIcon
                icon="carbon:network-4"
                style="font-size: 16px"
              />
              {{ selectedHop.label }}
            </span>
            <n-tag
              type="default"
              size="small"
              :bordered="false"
              style="
                text-transform: uppercase;
                letter-spacing: 0.05em;
                font-size: 0.6875rem;
              "
            >
              {{ t('monitoring.networkMap.pingState') }}
              {{
                selectedHop.status === "reachable" ? t('monitoring.networkMap.monitored') : t('monitoring.networkMap.unmonitored')
              }}
            </n-tag>
            <n-tag
              :type="hopStatusTag(selectedHop.status).type"
              size="small"
              :bordered="false"
              style="
                text-transform: uppercase;
                letter-spacing: 0.05em;
                font-size: 0.6875rem;
              "
            >
              {{ t('monitoring.networkMap.deviceState') }} {{ selectedHop.status.toUpperCase() }}
            </n-tag>
          </div>

          <!-- Tags + Metrics tabs -->
          <n-tabs
            v-model:value="metricTab"
            type="line"
            size="small"
            style="padding: 0 16px"
          >
            <n-tab-pane
              name="e2e"
              :tab="t('monitoring.networkMap.endToEndMetrics')"
            >
              <div
                v-if="e2eMetrics"
                class="metric-cards"
              >
                <div class="metric-card">
                  <span class="metric-card-label">{{ t('monitoring.networkMap.avgRttLatency') }}</span>
                  <span class="metric-card-value">{{ e2eMetrics.avgLat }}ms</span>
                </div>
                <div class="metric-card">
                  <span class="metric-card-label">{{ t('monitoring.networkMap.maxRttLatency') }}</span>
                  <span class="metric-card-value metric-card-value--warn">{{ e2eMetrics.maxLat }}ms</span>
                </div>
                <div class="metric-card">
                  <span class="metric-card-label">{{ t('monitoring.networkMap.minRttLatency') }}</span>
                  <span class="metric-card-value metric-card-value--good">{{ e2eMetrics.minLat }}ms</span>
                </div>
                <div class="metric-card">
                  <span class="metric-card-label">{{ t('monitoring.networkMap.unreachable') }}</span>
                  <span
                    class="metric-card-value"
                    :class="
                      parseFloat(e2eMetrics.unreachablePct) > 5
                        ? 'metric-card-value--error'
                        : 'metric-card-value--good'
                    "
                  >
                    {{ e2eMetrics.unreachablePct }}%
                  </span>
                </div>
                <div class="metric-card">
                  <span class="metric-card-label">{{ t('monitoring.networkMap.packetLossThisHop') }}</span>
                  <span
                    class="metric-card-value"
                    :class="
                      selectedHop.packetLoss > 1
                        ? 'metric-card-value--error'
                        : 'metric-card-value--good'
                    "
                  >
                    {{ selectedHop.packetLoss }}%
                  </span>
                </div>
                <div class="metric-card">
                  <span class="metric-card-label">{{ t('monitoring.networkMap.hopTtl') }}</span>
                  <span class="metric-card-value">{{
                    selectedHop.ttl > 0 ? selectedHop.ttl : "—"
                  }}</span>
                </div>
              </div>
            </n-tab-pane>
            <n-tab-pane
              name="hop"
              :tab="t('monitoring.networkMap.hopToHopLatency')"
            >
              <div class="hop-latency-table">
                <TfoDataTable
                  :columns="hopLatencyColumns"
                  :data="hopLatencyRows"
                  :row-key="(row: HopLatencyRow) => row.hop.id"
                  size="small"
                  clickable
                  @row-click="(row: HopLatencyRow) => { selectedHop = row.hop; }"
                />
              </div>
            </n-tab-pane>
            <n-tab-pane
              name="tags"
              :tab="t('monitoring.networkMap.tags')"
            >
              <div class="tags-grid">
                <span
                  v-for="(val, key) in selectedHop.tags"
                  :key="key"
                  class="tag-pill"
                >
                  <span class="tag-key">{{ key }}</span>:{{ val }}
                </span>
              </div>
            </n-tab-pane>
          </n-tabs>
        </div>
      </div>
    </n-spin>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/network-map/components/NetworkPathView.scss"></style>
