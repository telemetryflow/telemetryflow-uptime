<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// CacheInstanceDetailPanel — Right Panel drawer (TfoDetailPanel shell) for a
// single cache instance. Shares the useCacheDetail composable with the detail
// page (explicit instanceId option) so KPI derivations, charts, keyspace rows
// and metadata stay DRY. The detail PAGE keeps route-driven deep links.
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { TfoButton, TfoSectionLabel } from "@/platform";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import type { ColorKeyValueRow } from "@/platform/components/tables/TfoKeyValueColor.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { CACHE_ENGINES, type CacheEngineKey } from "../cacheEngine";
import { useCacheDetail } from "../useCacheDetail";
import CacheKeyspaceTable from "./CacheKeyspaceTable.vue";

const props = defineProps<{
  engineKey: CacheEngineKey;
  /** Instance to inspect; `null` keeps the drawer closed. */
  instanceId: string | null;
}>();
const emit = defineEmits<{ close: [] }>();

const { t } = useI18n();
const engine = CACHE_ENGINES[props.engineKey];
const layoutStore = useLayoutStore();

const isOpen = computed(() => !!props.instanceId);
watch(isOpen, (v) => layoutStore.toggleDetailPanel(v), { immediate: true });
watch(
  () => layoutStore.detailPanelOpen,
  (v) => {
    if (!v && props.instanceId) emit("close");
  },
);

const {
  loading,
  instance,
  panelStats,
  metadata,
  commandOption,
  throughputOption,
  memoryOption,
  hitRateOption,
  evictionsOption,
  keyspaceRows,
} = useCacheDetail(engine, { instanceId: () => props.instanceId ?? undefined });

// ── status banner (semantic color by instance.status) ────────────────────────
const STATUS_BANNER: Record<string, { bg: string; color: string; border: string; icon: string }> = {
  healthy: { bg: "rgba(34,197,94,0.12)", color: "#16a34a", border: "rgba(34,197,94,0.4)", icon: "carbon:checkmark-filled" },
  degraded: { bg: "rgba(245,158,11,0.12)", color: "#d97706", border: "rgba(245,158,11,0.4)", icon: "carbon:warning-filled" },
  unreachable: { bg: "rgba(239,68,68,0.12)", color: "#dc2626", border: "rgba(239,68,68,0.4)", icon: "carbon:error-filled" },
};
const UNKNOWN_BANNER = { bg: "rgba(148,163,184,0.14)", color: "#64748b", border: "rgba(148,163,184,0.4)", icon: "carbon:circle-dash" };

const banner = computed(() => STATUS_BANNER[instance.value?.status ?? ""] ?? UNKNOWN_BANNER);
const bannerText = computed(() => {
  const status = instance.value?.status;
  if (status === "healthy") return t("monitoring.cache.detail.statusBanner.healthy");
  if (status === "degraded") return t("monitoring.cache.detail.statusBanner.degraded");
  if (status === "unreachable") return t("monitoring.cache.detail.statusBanner.unreachable");
  return t("monitoring.cache.detail.statusBanner.unknown");
});

// ── metadata rows (KeyValueItems → ColorKeyValueRow[]) ───────────────────────
const META_PALETTE = ["#3b82f6", "#8b5cf6", "#14b8a6", "#6366f1", "#0ea5e9", "#ec4899"];
const metadataRows = computed<ColorKeyValueRow[]>(() =>
  metadata.value.map((m, i) => ({
    key: m.label,
    value: m.value,
    icon: m.icon,
    mono: m.mono,
    iconColor: m.badge ?? META_PALETTE[i % META_PALETTE.length],
  })),
);

const chartsCollapsed = ref(false);
</script>

<template>
  <TfoDetailPanel
    :title="instance?.displayName ?? (instanceId ?? '')"
    :subtitle="t('monitoring.cache.detail.pageSubtitle', { engine: engine.label })"
    :icon="engine.icon"
    :loading="loading && !instance"
  >
    <template v-if="instanceId" #stats>
      <TfoStatCard
        v-for="item in panelStats"
        :key="item.label"
        size="small"
        :label="item.label"
        :value="item.value"
        :icon="item.icon"
        :accent="item.accent"
        :value-color="item.valueColor"
        format="none"
      />
    </template>

    <template v-if="instanceId">
      <div
        class="status-banner"
        :style="{ backgroundColor: banner.bg, color: banner.color, borderColor: banner.border }"
      >
        <TfoIcon :icon="banner.icon" />
        <span>
          <strong>{{ instance?.status ?? t('monitoring.cache.status.unknown') }}</strong>
          — {{ bannerText }}
        </span>
      </div>

      <TfoSectionCard
        :title="t('monitoring.cache.overview.metricsSection')"
        icon="carbon:chart-line"
        v-model:collapsed="chartsCollapsed"
      >
        <div class="grid grid--2">
          <TfoChartPanel
            widget-id="CAH10010"
            signal="metrics"
            :title="t('monitoring.cache.metrics.throughput')"
            :subtitle="t('monitoring.cache.detail.throughputSubtitle')"
            icon="carbon:flash"
            unit="ops/s"
            :description="t('monitoring.cache.detail.throughputDesc')"
            :option="throughputOption"
            :height="CHART_HEIGHT_MINI"
            :loading="loading"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="CAH10011"
            signal="metrics"
            :title="t('monitoring.cache.metrics.memoryUsage')"
            :subtitle="t('monitoring.cache.detail.memoryUsageSubtitle')"
            icon="carbon:memory"
            unit="B"
            :description="t('monitoring.cache.detail.memoryDesc')"
            :option="memoryOption"
            :height="CHART_HEIGHT_MINI"
            :loading="loading"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="CAH10012"
            signal="metrics"
            :title="t('monitoring.cache.metrics.hitRate')"
            :subtitle="t('monitoring.cache.detail.hitRateSubtitle')"
            icon="carbon:target"
            unit="%"
            :description="t('monitoring.cache.detail.hitRateDesc')"
            :option="hitRateOption"
            :height="CHART_HEIGHT_MINI"
            :loading="loading"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="CAH10013"
            signal="metrics"
            :title="t('monitoring.cache.detail.commandStats')"
            :subtitle="t('monitoring.cache.detail.commandSubtitle')"
            icon="carbon:terminal"
            unit="ops/s"
            :description="t('monitoring.cache.detail.commandDesc')"
            :option="commandOption"
            :height="CHART_HEIGHT_MINI"
            :loading="loading"
            show-query-bar
            :query-collapsed="true"
          />
          <TfoChartPanel
            widget-id="CAH10014"
            signal="metrics"
            :title="t('monitoring.cache.metrics.evictions')"
            :subtitle="t('monitoring.cache.detail.evictionsSubtitle')"
            icon="carbon:trash-can"
            unit="keys"
            :description="t('monitoring.cache.detail.evictionsDesc')"
            :option="evictionsOption"
            :height="CHART_HEIGHT_MINI"
            :loading="loading"
            show-query-bar
            :query-collapsed="true"
          />
        </div>
      </TfoSectionCard>

      <TfoSectionLabel :label="t('monitoring.cache.detail.metadataTitle')" icon="carbon:information" />
      <TfoKeyValueColor :rows="metadataRows" />

      <TfoSectionLabel :label="t('monitoring.cache.keyspace.title')" icon="carbon:data-view-alt" :count="keyspaceRows.length" />
      <CacheKeyspaceTable :rows="keyspaceRows" :loading="loading" title="" icon="" />

      <TfoRawJsonSection
        :data="(instance ?? {}) as unknown as Record<string, unknown>"
        :label="t('monitoring.cache.detail.rawTitle')"
        :title="t('common.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <template v-if="instanceId" #foot>
      <TfoButton variant="ghost" size="sm" @click="emit('close')">
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>
