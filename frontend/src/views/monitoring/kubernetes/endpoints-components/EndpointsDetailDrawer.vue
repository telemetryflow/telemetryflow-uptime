<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// EndpointsDetailDrawer — right-side detail panel built on the shared
// TfoDetailPanel shell (same design scheme as the Agent Monitoring / Node
// detail panels: .detail-panel > head / stats / body / foot). Key/value data
// renders via TfoKeyValueColor and the raw JSON via the shared
// TfoRawJsonSection. Mirrors NodeDetailDrawer's v-model:show ↔
// useLayoutStore bridge so the endpoints.vue wiring stays in lockstep.
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { ColorKeyValueRow } from "@/platform";
import { TfoButton } from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import { useAppStore } from "@/store/app";
import type { EChartsOption } from "echarts";
import { buildK8sTrendOption } from "../shared/k8sChartOption";

interface EndpointRow {
  key: string;
  name: string;
  namespace: string;
  endpoints: string;
  age: string;
}

const props = defineProps<{
  endpoint: EndpointRow | null;
}>();

const show = defineModel<boolean>("show", { default: false });

// Bridge v-model:show with TfoDetailPanel's layout-store open state so the
// existing endpoints.vue wiring keeps working without changes.
const { t } = useI18n();
const layoutStore = useLayoutStore();
watch(
  () => show.value,
  (v) => layoutStore.toggleDetailPanel(v),
  { immediate: true },
);
watch(
  () => layoutStore.detailPanelOpen,
  (v) => {
    if (!v && show.value) show.value = false;
  },
);

const hasAddresses = computed(() => {
  const e = props.endpoint?.endpoints;
  return !!e && e !== "<none>" && e !== "-" && e !== "";
});

const addressCount = computed(() => {
  if (!hasAddresses.value) return 0;
  return props.endpoint!.endpoints.split(",").filter((s) => s.trim()).length;
});

const infoRows = computed<ColorKeyValueRow[]>(() => {
  const e = props.endpoint;
  if (!e) return [];
  return [
    { key: t('monitoring.kubernetes.shared.colName'), value: e.name, icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t('monitoring.kubernetes.shared.colNamespace'), value: e.namespace, icon: "carbon:box", iconColor: "#14b8a6" },
    { key: t('monitoring.kubernetes.endpoints.colEndpoints'), value: e.endpoints, icon: "carbon:network-3", iconColor: "#6366f1", mono: true },
    { key: t('monitoring.kubernetes.endpoints.addresses'), value: addressCount.value, icon: "carbon:network-4", iconColor: "#3b82f6", mono: true },
    { key: t('monitoring.kubernetes.shared.colAge'), value: e.age, icon: "carbon:time", iconColor: "#94a3b8" },
  ];
});

// Raw JSON payload for TfoRawJsonSection (widen the row to a plain record).
const rawJsonData = computed<Record<string, unknown>>(
  () => (props.endpoint ?? {}) as unknown as Record<string, unknown>,
);

// ── Trends: ready vs not-ready endpoint count over time ─────────────────────
// No dedicated time-series exists for endpoint readiness, so derive a flat
// trend from the current address count over the global time range (never blank).
const appStore = useAppStore();
const trendsCollapsed = ref(false);

const readinessTrendOption = computed<EChartsOption>(() => {
  const { start, end } = appStore.globalTimeRange;
  const readyVal = addressCount.value;
  const notReadyVal = hasAddresses.value ? 0 : 1;
  // AGT10013-standard trend builder — no tooltip/grid/legend/dataZoom overrides.
  return buildK8sTrendOption([
    {
      name: t("monitoring.kubernetes.shared.ready"),
      data: [[start, readyVal], [end, readyVal]] as Array<[number, number]>,
      color: "#22c55e",
    },
    {
      name: t("monitoring.kubernetes.shared.notReady"),
      data: [[start, notReadyVal], [end, notReadyVal]] as Array<
        [number, number]
      >,
      color: "#f59e0b",
    },
  ]);
});
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('monitoring.kubernetes.endpoints.detailTitle')"
    icon="carbon:connect"
  >
    <!-- Stats row -->
    <template
      v-if="endpoint"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:status-resolved"
        :accent="hasAddresses ? 'success' : 'warning'"
        :value-color="hasAddresses ? '#22c55e' : '#f59e0b'"
        :label="t('monitoring.kubernetes.shared.ready')"
        :value="hasAddresses ? t('monitoring.kubernetes.shared.yes') : t('monitoring.kubernetes.shared.no')"
      />
      <TfoStatCard
        size="small"
        icon="carbon:network-4"
        accent="primary"
        value-color="#3b82f6"
        :label="t('monitoring.kubernetes.endpoints.addresses')"
        :value="addressCount"
      />
      <TfoStatCard
        size="small"
        icon="carbon:box"
        accent="info"
        value-color="#8b5cf6"
        :label="t('monitoring.kubernetes.shared.colNamespace')"
        :value="endpoint.namespace || '—'"
      />
      <TfoStatCard
        size="small"
        icon="carbon:time"
        accent="warning"
        value-color="#f59e0b"
        :label="t('monitoring.kubernetes.shared.colAge')"
        :value="endpoint.age || '—'"
      />
    </template>

    <!-- Body -->
    <template v-if="endpoint">
      <!-- Status Banner -->
      <div
        class="status-banner"
        :class="{ ready: hasAddresses }"
      >
        <TfoIcon
          :icon="
            hasAddresses ? 'carbon:checkmark-filled' : 'carbon:warning-alt-filled'
          "
        />
        <span>{{ hasAddresses ? t('monitoring.kubernetes.shared.servingAddresses') : t('monitoring.kubernetes.shared.noAddresses') }}</span>
      </div>

      <!-- Trends -->
      <TfoSectionCard
        :title="t('monitoring.kubernetes.shared.resourceUsageTrends')"
        icon="carbon:chart-line"
        v-model:collapsed="trendsCollapsed"
      >
        <TfoChartPanel
          widget-id="K8S10137"
          signal="metrics"
          unit=""
          :title="t('monitoring.kubernetes.shared.endpointReadiness')"
          :subtitle="t('monitoring.kubernetes.shared.endpointReadinessSubtitle')"
          :description="t('monitoring.kubernetes.shared.endpointReadiness')"
          icon="carbon:chart-line"
          :option="readinessTrendOption"
          :height="CHART_HEIGHT_MINI"
          :loading="false"
          show-query-bar
            :query-collapsed="true"
        />
      </TfoSectionCard>

      <!-- Basic Information -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.shared.basicInformation')"
        icon="carbon:information"
        :rows="infoRows"
      />

      <!-- Raw JSON -->
      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('monitoring.kubernetes.endpoints.rawJsonTitle')"
        :title="t('monitoring.kubernetes.shared.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <!-- Footer -->
    <template
      v-if="endpoint"
      #foot
    >
      <TfoButton
        variant="ghost"
        size="sm"
        @click="show = false"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>

<style
  scoped
  lang="scss"
  src="@/styles/sfc/views/monitoring/kubernetes/endpoints-components/EndpointsDetailDrawer.scss"
></style>
