<script setup lang="ts">
// ServiceFlowDetailDrawer — right-side detail panel (shared TfoDetailPanel
// shell) for a single service-to-service flow: throughput, error rate,
// latency, protocol and health. Matches the "Right Panel Details" reference
// (ResourceDetailDrawer): #stats KPI strip, TfoKeyValueColor sections,
// TfoRawJsonSection, footer TfoButton Close.
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { TfoButton } from "@/platform";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { ColorKeyValueRow } from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import type { ServiceTrafficRow } from "./types";

interface Props {
  show: boolean;
  selected: ServiceTrafficRow | null;
}
const props = defineProps<Props>();
const emit = defineEmits<{ "update:show": [value: boolean] }>();

const { t } = useI18n();

const layoutStore = useLayoutStore();
watch(
  () => props.show,
  (v) => layoutStore.toggleDetailPanel(v),
  { immediate: true },
);
watch(
  () => layoutStore.detailPanelOpen,
  (v) => {
    if (!v && props.show) emit("update:show", false);
  },
);

const STATUS_COLOR: Record<string, string> = {
  healthy: "#22c55e",
  degraded: "#f59e0b",
  unhealthy: "#ef4444",
  unknown: "#94a3b8",
};
function statusColor(s: string): string {
  return STATUS_COLOR[s] ?? STATUS_COLOR.unknown;
}
function errorRateColor(rate: number): string {
  return rate >= 5 ? "#ef4444" : rate >= 1 ? "#f59e0b" : "#22c55e";
}

// Raw JSON payload for TfoRawJsonSection (widen the typed row to a plain record).
const rawJsonData = computed<Record<string, unknown>>(
  () => (props.selected ?? {}) as unknown as Record<string, unknown>,
);

const flowRows = computed<ColorKeyValueRow[]>(() => {
  const r = props.selected;
  if (!r) return [];
  return [
    { key: t("monitoring.kubernetes.serviceTrafficMap.colSource"), value: r.source, icon: "carbon:arrow-up-right", iconColor: "#6366f1", mono: true },
    { key: t("monitoring.kubernetes.serviceTrafficMap.colTarget"), value: r.target, icon: "carbon:arrow-down-right", iconColor: "#0ea5e9", mono: true },
    { key: t("monitoring.kubernetes.serviceTrafficMap.colProtocol"), value: r.protocol, icon: "carbon:connection-signal", iconColor: "#8b5cf6" },
    { key: t("monitoring.kubernetes.shared.colStatus"), value: r.status, icon: "carbon:pulse", iconColor: statusColor(r.status), valueColor: statusColor(r.status) },
  ];
});

const metricRows = computed<ColorKeyValueRow[]>(() => {
  const r = props.selected;
  if (!r) return [];
  return [
    { key: t("monitoring.kubernetes.serviceTrafficMap.colRps"), value: `${r.rps} req/s`, icon: "carbon:activity", iconColor: "#06b6d4", mono: true },
    { key: t("monitoring.kubernetes.serviceTrafficMap.colErrorRate"), value: `${r.errorRate}%`, icon: "carbon:error", iconColor: errorRateColor(r.errorRate), valueColor: errorRateColor(r.errorRate) },
    { key: t("monitoring.kubernetes.serviceTrafficMap.colLatency"), value: `${r.avgLatency} ms`, icon: "carbon:time", iconColor: "#f59e0b", mono: true },
  ];
});

const title = computed(() =>
  props.selected ? `${props.selected.source} → ${props.selected.target}` : "",
);
</script>

<template>
  <TfoDetailPanel :title="title" icon="carbon:network-3">
    <!-- KPI strip: 4 small stat cards → 2×2 via the detail-panel stats shell -->
    <template
      v-if="selected"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:activity"
        :value-color="'#06b6d4'"
        :label="t('monitoring.kubernetes.serviceTrafficMap.colRps')"
        :value="`${selected.rps}`"
      />
      <TfoStatCard
        size="small"
        icon="carbon:time"
        :value-color="'#f59e0b'"
        :label="t('monitoring.kubernetes.serviceTrafficMap.colLatency')"
        :value="`${selected.avgLatency} ms`"
      />
      <TfoStatCard
        size="small"
        icon="carbon:error"
        :value-color="errorRateColor(selected.errorRate)"
        :label="t('monitoring.kubernetes.serviceTrafficMap.colErrorRate')"
        :value="`${selected.errorRate}%`"
      />
      <TfoStatCard
        size="small"
        icon="carbon:pulse"
        :value-color="statusColor(selected.status)"
        :label="t('monitoring.kubernetes.shared.colStatus')"
        :value="selected.status"
      />
    </template>

    <template v-if="selected">
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.shared.viewDetails')"
        icon="carbon:information"
        :rows="flowRows"
      />
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.serviceTrafficMap.requestRate')"
        icon="carbon:activity"
        :rows="metricRows"
      />

      <!-- Raw JSON -->
      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('monitoring.kubernetes.serviceTrafficMap.rawJson')"
        :title="t('monitoring.kubernetes.shared.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <template
      v-if="selected"
      #foot
    >
      <TfoButton
        variant="ghost"
        size="sm"
        @click="emit('update:show', false)"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>
