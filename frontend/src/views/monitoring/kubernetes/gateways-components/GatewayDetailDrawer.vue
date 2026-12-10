<script setup lang="ts">
// GatewayDetailDrawer — right-side detail panel for a K8s Gateway (Gateway API),
// built on the shared TfoDetailPanel shell (same scheme as PodDetailDrawer).
// Bridges the parent's v-model:show with TfoDetailPanel's layout-store open state.
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { TfoSectionLabel } from "@/platform";
import type { ColorKeyValueRow } from "@/platform";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import { TfoButton } from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import { formatAge } from "@/utils/format";
import type { K8sGateway } from "@/api/kubernetes";

interface Props {
  show: boolean;
  selectedGateway: K8sGateway | null;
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

function statusVariant(
  status: string,
): "success" | "warning" | "error" | "default" {
  if (status === "Programmed") return "success";
  if (status === "Pending") return "warning";
  if (status === "Invalid" || status === "Failed") return "error";
  return "default";
}

const STATUS_COLOR: Record<string, string> = {
  success: "#22c55e",
  warning: "#f59e0b",
  error: "#ef4444",
  default: "#94a3b8",
};

// Status banner (matches the global .status-banner tinted strip — is-success /
// is-error / is-info are the only defined modifiers, so warning/default → info).
const BANNER_CLASS: Record<string, string> = {
  success: "is-success",
  error: "is-error",
  warning: "is-info",
  default: "is-info",
};
const BANNER_ICON: Record<string, string> = {
  success: "carbon:checkmark-filled",
  error: "carbon:error-filled",
  warning: "carbon:warning-filled",
  default: "carbon:information-filled",
};
const bannerVariant = computed(() =>
  statusVariant(props.selectedGateway?.status ?? ""),
);

// Raw JSON payload for TfoRawJsonSection (widen the typed row to a plain record).
const rawJsonData = computed<Record<string, unknown>>(
  () => (props.selectedGateway ?? {}) as unknown as Record<string, unknown>,
);

const gatewayAge = computed(() => {
  const gw = props.selectedGateway;
  if (!gw) return "-";
  return formatAge(gw.createdAt ?? gw.age ?? "");
});

const infoRows = computed<ColorKeyValueRow[]>(() => {
  const gw = props.selectedGateway;
  if (!gw) return [];
  const statusColor = STATUS_COLOR[statusVariant(gw.status)];
  return [
    { key: t("monitoring.kubernetes.shared.colName"), value: gw.name, icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t("monitoring.kubernetes.shared.colNamespace"), value: gw.namespace, icon: "carbon:box", iconColor: "#14b8a6" },
    { key: t("monitoring.kubernetes.gateways.colClass"), value: gw.gatewayClassName || "-", icon: "carbon:categories", iconColor: "#8b5cf6" },
    { key: t("monitoring.kubernetes.shared.colStatus"), value: gw.status || "-", icon: "carbon:pulse", iconColor: statusColor, valueColor: statusColor },
    { key: t("monitoring.kubernetes.gateways.colAttached"), value: gw.attachedRoutes ?? 0, icon: "carbon:flow", iconColor: "#6366f1" },
    { key: t("monitoring.kubernetes.shared.colAge"), value: gatewayAge.value, icon: "carbon:time", iconColor: "#94a3b8" },
  ];
});

const listenerRows = computed<ColorKeyValueRow[]>(() => {
  const ls = props.selectedGateway?.listeners ?? [];
  return ls.map((l) => {
    const base = `${l.protocol}:${l.port}`;
    return {
      key: l.name,
      value: l.tlsMode ? `${base} (TLS ${l.tlsMode})` : base,
      icon: "carbon:port-output",
      iconColor: "#0ea5e9",
      mono: true,
    };
  });
});

const addressRows = computed<ColorKeyValueRow[]>(() => {
  const a = props.selectedGateway?.addresses ?? [];
  return a.map((x, i) => ({
    key: x.type || `#${i + 1}`,
    value: x.value,
    icon: "carbon:network-3",
    iconColor: "#22c55e",
    mono: true,
  }));
});
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('monitoring.kubernetes.gateways.detailTitle')"
    icon="carbon:gateway"
  >
    <template
      v-if="selectedGateway"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:status-resolved"
        :accent="statusVariant(selectedGateway.status)"
        :label="t('monitoring.kubernetes.shared.colStatus')"
        :value="selectedGateway.status || '-'"
      />
      <TfoStatCard
        size="small"
        icon="carbon:network-3"
        accent="info"
        :label="t('monitoring.kubernetes.gateways.colListeners')"
        :value="(selectedGateway.listeners || []).length"
      />
      <TfoStatCard
        size="small"
        icon="carbon:flow"
        accent="primary"
        :label="t('monitoring.kubernetes.gateways.colAttached')"
        :value="selectedGateway.attachedRoutes ?? 0"
      />
      <TfoStatCard
        size="small"
        icon="carbon:categories"
        accent="warning"
        :label="t('monitoring.kubernetes.gateways.colClass')"
        :value="selectedGateway.gatewayClassName || '-'"
      />
    </template>

    <template v-if="selectedGateway">
      <!-- Status banner -->
      <div
        class="status-banner"
        :class="BANNER_CLASS[bannerVariant]"
      >
        <TfoIcon :icon="BANNER_ICON[bannerVariant]" />
        <span>
          <strong>{{ (selectedGateway.status || "-").toUpperCase() }}</strong>
          · {{ selectedGateway.name }}
        </span>
      </div>

      <!-- Basic Information -->
      <div class="detail-section">
        <TfoSectionLabel
          icon="carbon:information"
          :label="t('monitoring.kubernetes.shared.basicInformation')"
        />
        <TfoKeyValueColor :rows="infoRows" />
      </div>

      <!-- Listeners -->
      <div class="detail-section">
        <TfoSectionLabel
          icon="carbon:network-3"
          :label="t('monitoring.kubernetes.gateways.listenersSection')"
          :count="listenerRows.length"
        />
        <TfoKeyValueColor
          :rows="listenerRows"
          :empty-text="t('common.noData')"
        />
      </div>

      <!-- Addresses -->
      <div class="detail-section">
        <TfoSectionLabel
          icon="carbon:location"
          :label="t('monitoring.kubernetes.gateways.addressesSection')"
          :count="addressRows.length"
        />
        <TfoKeyValueColor
          :rows="addressRows"
          :empty-text="t('common.noData')"
        />
      </div>

      <!-- Raw JSON -->
      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('monitoring.kubernetes.shared.rawJson')"
        :title="t('monitoring.kubernetes.shared.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <template
      v-if="selectedGateway"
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
        {{ t("common.close") }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/k8s-detail-status-banner.scss"></style>
