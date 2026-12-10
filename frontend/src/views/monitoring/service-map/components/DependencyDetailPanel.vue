<script setup lang="ts">
/**
 * Dependency Detail Panel - Drawer View
 * Displays detailed dependency information between two services
 */

import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { useLayoutStore } from "@/platform/stores/layout";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import { TfoButton, TfoKeyValueColor, TfoSectionLabel, type ColorKeyValueRow } from "@/platform";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import TagBadge from "@/components/common/TagBadge.vue";
import { formatDateTime } from "@/utils/format";
import type {
  ServiceNode,
  ServiceDependency,
} from "@/api/service-map";

const props = defineProps<{
  show: boolean;
  dependency: ServiceDependency | null;
  services: ServiceNode[];
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
}>();

const { t } = useI18n();

const layoutStore = useLayoutStore();
watch(() => props.show, (v) => layoutStore.toggleDetailPanel(v), { immediate: true });
watch(() => layoutStore.detailPanelOpen, (v) => { if (!v) emit("update:show", false); });

// ==================== COMPUTED ====================

const sourceService = computed(() => {
  if (!props.dependency) return null;
  return props.services.find((s) => s.id === props.dependency!.sourceServiceId) || null;
});

const targetService = computed(() => {
  if (!props.dependency) return null;
  return props.services.find((s) => s.id === props.dependency!.targetServiceId) || null;
});

const healthColor = computed(() => {
  if (!props.dependency) return "#9ca3af";
  return props.dependency.isHealthy ? "#22c55e" : "#ef4444";
});

const healthLabel = computed(() => {
  if (!props.dependency) return t("monitoring.serviceMap.health.unknown");
  return props.dependency.isHealthy
    ? t("monitoring.serviceMap.health.healthy")
    : t("monitoring.serviceMap.health.unhealthy");
});

const healthTagType = computed<"success" | "error" | "default">(() => {
  if (!props.dependency) return "default";
  return props.dependency.isHealthy ? "success" : "error";
});

const EM_DASH = "—";

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return `${n}`;
}

function formatTimestamp(ts: number): string {
  return formatDateTime(ts);
}

function getErrorRateColor(rate: number): string {
  if (rate > 5) return "#ef4444";
  if (rate > 1) return "#f59e0b";
  return "#10b981";
}

// Trace-derived RED value formatter: "—" when genuinely absent (null/undefined,
// or 0 on a catalog-sourced dependency with no observed traffic).
function fmtOrDash(
  value: number | null | undefined,
  format: (n: number) => string,
  absentWhenZero = false,
): string {
  if (value === null || value === undefined) return EM_DASH;
  if (value === 0 && absentWhenZero) return EM_DASH;
  return format(value);
}

// Catalog-sourced dependencies have no observed traffic → zeros are absent.
const metricsAbsent = computed(
  () =>
    (props.dependency?.metadata as { source?: string } | undefined)?.source ===
    "catalog",
);

// ── Metrics rows (TfoKeyValueColor) — tags preserved via slots ───────────────
const metricsRows = computed<ColorKeyValueRow[]>(() => {
  const d = props.dependency;
  if (!d) return [];
  const absent = metricsAbsent.value;
  const hasErrorRate = d.errorRate != null && !(d.errorRate === 0 && absent);
  return [
    { key: t("monitoring.serviceMap.dependency.type"), icon: "carbon:category", iconColor: "#6366f1", slot: "type" },
    { key: t("monitoring.serviceMap.dependency.protocol"), value: d.protocol, icon: "carbon:connect", iconColor: "#0ea5e9", mono: true },
    { key: t("monitoring.serviceMap.dependency.requestRate"), value: fmtOrDash(d.requestRate, (v) => `${formatNumber(v)}/min`, absent), icon: "carbon:meter", iconColor: "#3b82f6", mono: true },
    {
      key: t("monitoring.serviceMap.dependency.errorRate"),
      value: fmtOrDash(d.errorRate, (v) => `${v}%`, absent),
      icon: "carbon:error-outline",
      iconColor: hasErrorRate ? getErrorRateColor(d.errorRate) : "#94a3b8",
      valueColor: hasErrorRate ? getErrorRateColor(d.errorRate) : undefined,
    },
    { key: t("monitoring.serviceMap.dependency.avgLatency"), value: fmtOrDash(d.avgLatency, (v) => `${v}ms`, absent), icon: "carbon:time", iconColor: "#0ea5e9", mono: true },
    {
      key: t("monitoring.serviceMap.dependency.p99Latency"),
      value: fmtOrDash(d.p99Latency, (v) => `${v}ms`, absent),
      icon: "carbon:time",
      iconColor: "#f59e0b",
      valueColor: d.p99Latency != null && d.p99Latency > 500 ? "#ef4444" : undefined,
    },
    { key: t("monitoring.serviceMap.dependency.health"), icon: "carbon:pulse", iconColor: healthColor.value, slot: "health" },
    { key: t("monitoring.serviceMap.dependency.criticalPath"), icon: "carbon:flash", iconColor: d.isCriticalPath ? "#f59e0b" : "#94a3b8", slot: "criticalPath" },
  ];
});

// ── Metadata rows ────────────────────────────────────────────────────────────
const metadataRows = computed<ColorKeyValueRow[]>(() => {
  const meta = props.dependency?.metadata;
  if (!meta) return [];
  return Object.entries(meta).map(([key, value]) => ({
    key,
    value: String(value),
    icon: "carbon:tag",
    iconColor: "#14b8a6",
    mono: true,
  }));
});

// ── Timeline rows ────────────────────────────────────────────────────────────
const timelineRows = computed<ColorKeyValueRow[]>(() => {
  const d = props.dependency;
  if (!d) return [];
  return [
    { key: t("monitoring.serviceMap.dependency.discovered"), value: formatTimestamp(d.discoveredAt), icon: "carbon:calendar", iconColor: "#8b5cf6", mono: true },
    { key: t("monitoring.serviceMap.dependency.lastSeen"), value: formatTimestamp(d.lastSeenAt), icon: "carbon:time", iconColor: "#0ea5e9", mono: true },
  ];
});

// ── KPI strip (Card Stat Panel small — 2×2) : per-dependency RED ─────────────
const kpiCards = computed(() => {
  const d = props.dependency;
  if (!d) return [];
  const absent = metricsAbsent.value;
  const hasErr = d.errorRate != null && !(d.errorRate === 0 && absent);
  return [
    { label: t("monitoring.serviceMap.dependency.requestRate"), value: fmtOrDash(d.requestRate, (v) => `${formatNumber(v)}/min`, absent), icon: "carbon:meter", valueColor: "#3b82f6" },
    { label: t("monitoring.serviceMap.dependency.errorRate"), value: fmtOrDash(d.errorRate, (v) => `${v}%`, absent), icon: "carbon:error-outline", valueColor: hasErr ? getErrorRateColor(d.errorRate) : "#94a3b8" },
    { label: t("monitoring.serviceMap.dependency.avgLatency"), value: fmtOrDash(d.avgLatency, (v) => `${v}ms`, absent), icon: "carbon:time", valueColor: "#0ea5e9" },
    { label: t("monitoring.serviceMap.dependency.p99Latency"), value: fmtOrDash(d.p99Latency, (v) => `${v}ms`, absent), icon: "carbon:time", valueColor: d.p99Latency != null && d.p99Latency > 500 ? "#ef4444" : "#f59e0b" },
  ];
});

// Raw JSON payload for TfoRawJsonSection (widen the typed dependency to a record).
const rawJsonData = computed<Record<string, unknown>>(
  () => (props.dependency ?? {}) as unknown as Record<string, unknown>,
);
</script>

<template>
  <!-- v-if="show": unmount when closed. This panel and ServiceDetailPanel
       share ONE global layoutStore.detailPanelOpen state while each renders
       its own Teleport'd drawer — without the v-if BOTH drawers stack in the
       DOM when either opens, and this (possibly empty) one covers the other. -->
  <TfoDetailPanel
    v-if="show"
    :title="dependency ? `${sourceService?.displayName || '?'} → ${targetService?.displayName || '?'}` : t('monitoring.serviceMap.dependency.title')"
    :subtitle="dependency ? `${dependency.protocol} · ${dependency.type}` : undefined"
    icon="carbon:data-connected"
  >
      <!-- KPI strip: 4 small stat cards → 2×2 (per-dependency RED) -->
      <template
        v-if="dependency"
        #stats
      >
        <TfoStatCard
          v-for="c in kpiCards"
          :key="c.label"
          size="small"
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :value-color="c.valueColor"
        />
      </template>

      <template v-if="dependency">
        <!-- Health Status Banner -->
        <div
          class="status-banner"
          :style="{ backgroundColor: `${healthColor}15`, borderColor: `${healthColor}30` }"
        >
          <TfoIcon
            :icon="dependency.isHealthy ? 'carbon:checkmark-filled' : 'carbon:warning-filled'"
            :style="{ color: healthColor, fontSize: '20px' }"
          />
          <div>
            <div class="status-banner-title">
              {{ healthLabel }}
            </div>
            <div class="status-banner-subtitle">
              {{ dependency.protocol }} · {{ dependency.type }}
            </div>
          </div>
          <NTag
            v-if="dependency.isCriticalPath"
            type="warning"
            size="small"
            round
          >
            <template #icon>
              <TfoIcon icon="carbon:flash-filled" />
            </template>
            {{ t('monitoring.serviceMap.dependency.criticalPath') }}
          </NTag>
        </div>

        <!-- Source & Target -->
        <div class="detail-section">
          <TfoSectionLabel icon="carbon:flow-connection" :label="t('monitoring.serviceMap.dependency.connection')" />
          <div class="connection-flow">
            <div class="flow-endpoint">
              <div class="flow-label">
                {{ t('monitoring.serviceMap.dependency.source') }}
              </div>
              <div class="flow-service">
                <NTag
                  type="info"
                  size="small"
                  round
                >
                  {{ sourceService?.type || 'unknown' }}
                </NTag>
                <strong>{{ sourceService?.displayName || sourceService?.name || dependency.sourceServiceId }}</strong>
              </div>
              <div
                v-if="sourceService"
                class="flow-namespace"
              >
                {{ sourceService.namespace }} · {{ sourceService.environment }}
              </div>
            </div>
            <div class="flow-arrow">
              <TfoIcon
                icon="carbon:arrow-down"
                style="font-size: 20px; color: var(--n-text-color-3);"
              />
            </div>
            <div class="flow-endpoint">
              <div class="flow-label">
                {{ t('monitoring.serviceMap.dependency.target') }}
              </div>
              <div class="flow-service">
                <NTag
                  type="info"
                  size="small"
                  round
                >
                  {{ targetService?.type || 'unknown' }}
                </NTag>
                <strong>{{ targetService?.displayName || targetService?.name || dependency.targetServiceId }}</strong>
              </div>
              <div
                v-if="targetService"
                class="flow-namespace"
              >
                {{ targetService.namespace }} · {{ targetService.environment }}
              </div>
            </div>
          </div>
        </div>

        <!-- Metrics -->
        <TfoKeyValueColor
          :title="t('monitoring.serviceMap.dependency.metrics')"
          icon="carbon:chart-line"
          :rows="metricsRows"
        >
          <template #value-type>
            <TagBadge :label="dependency.type" />
          </template>
          <template #value-health>
            <NTag :type="healthTagType" size="small" round>
              {{ healthLabel }}
            </NTag>
          </template>
          <template #value-criticalPath>
            <NTag :type="dependency.isCriticalPath ? 'warning' : 'default'" size="small" round>
              {{ dependency.isCriticalPath ? t('monitoring.serviceMap.dependency.yes') : t('monitoring.serviceMap.dependency.no') }}
            </NTag>
          </template>
        </TfoKeyValueColor>

        <!-- Metadata -->
        <TfoKeyValueColor
          v-if="metadataRows.length > 0"
          :title="t('monitoring.serviceMap.dependency.metadata')"
          icon="carbon:data-structured"
          :rows="metadataRows"
        />

        <!-- Timestamps -->
        <TfoKeyValueColor
          :title="t('monitoring.serviceMap.dependency.timeline')"
          icon="carbon:time"
          :rows="timelineRows"
        />

        <!-- Raw JSON -->
        <TfoRawJsonSection
          :data="rawJsonData"
          :label="t('monitoring.serviceMap.dg.rawJson')"
          :title="t('common.viewRawJson')"
          icon="code"
          :default-open="false"
          class="tfo-rawjson-section detail-section"
        />
      </template>

      <template v-else>
        <div class="empty-state">
          <TfoIcon
            icon="carbon:flow-connection"
            style="font-size: 48px; opacity: 0.3;"
          />
          <p>{{ t('monitoring.serviceMap.dependency.emptyHint') }}</p>
        </div>
      </template>

    <!-- Standard footer — Close (TFO button standard) -->
    <template #foot>
      <TfoButton
        variant="ghost"
        size="sm"
        @click="layoutStore.toggleDetailPanel(false)"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/service-map/components/DependencyDetailPanel.scss"></style>
