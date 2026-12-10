<script setup lang="ts">
// NetworkPolicyDetailDrawer — right-side detail panel built on the shared
// TfoDetailPanel shell (same scheme as PodDetailDrawer). Shows policy info,
// ingress/egress rule summaries as TfoKeyValueTable blocks, plus raw JSON.
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { TfoButton, TfoSectionLabel } from "@/platform";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { ColorKeyValueRow } from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import type { NetworkPolicyRow } from "./types";

interface Props {
  show: boolean;
  selectedPolicy: NetworkPolicyRow | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  "update:show": [value: boolean];
}>();

const { t } = useI18n();

// Bridge the parent's v-model:show with TfoDetailPanel's layout-store open
// state (same pattern as PodDetailDrawer).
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

// Status banner (uses the global .status-banner tinted strip).
const isActive = computed(() => props.selectedPolicy?.status === "active");

// Raw JSON payload for TfoRawJsonSection (widen the typed row to a plain record).
const rawJsonData = computed<Record<string, unknown>>(
  () => (props.selectedPolicy ?? {}) as unknown as Record<string, unknown>,
);

const policyInfoRows = computed<ColorKeyValueRow[]>(() => {
  const p = props.selectedPolicy;
  if (!p) return [];
  return [
    { key: t("monitoring.kubernetes.networkPolicy.colName"), value: p.name, icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t("monitoring.kubernetes.shared.colNamespace"), value: p.namespace, icon: "carbon:box", iconColor: "#14b8a6" },
    { key: t("monitoring.kubernetes.networkPolicy.colPolicyTypes"), value: p.policyTypes, icon: "carbon:rule", iconColor: "#06b6d4" },
    { key: t("monitoring.kubernetes.networkPolicy.colPodSelector"), value: p.podSelector, icon: "carbon:filter", iconColor: "#8b5cf6", mono: true },
    { key: t("monitoring.kubernetes.shared.colStatus"), value: p.status, icon: "carbon:pulse", iconColor: p.status === 'active' ? '#22c55e' : '#94a3b8', valueColor: p.status === 'active' ? '#22c55e' : '#94a3b8' },
  ];
});

const ingressRows = computed<ColorKeyValueRow[]>(() => {
  const p = props.selectedPolicy;
  if (!p) return [];
  const enforced = p.policyTypes.toLowerCase().includes("ingress");
  return [
    { key: t("monitoring.kubernetes.networkPolicy.colIngress"), value: p.ingressRules, icon: "carbon:login", iconColor: "#6366f1" },
    { key: t("monitoring.kubernetes.networkPolicy.enforced"), value: enforced, icon: "carbon:security", iconColor: enforced ? '#22c55e' : '#94a3b8', valueColor: enforced ? '#22c55e' : '#94a3b8' },
  ];
});

const egressRows = computed<ColorKeyValueRow[]>(() => {
  const p = props.selectedPolicy;
  if (!p) return [];
  const enforced = p.policyTypes.toLowerCase().includes("egress");
  return [
    { key: t("monitoring.kubernetes.networkPolicy.colEgress"), value: p.egressRules, icon: "carbon:logout", iconColor: "#f59e0b" },
    { key: t("monitoring.kubernetes.networkPolicy.enforced"), value: enforced, icon: "carbon:security", iconColor: enforced ? '#22c55e' : '#94a3b8', valueColor: enforced ? '#22c55e' : '#94a3b8' },
  ];
});
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="selectedPolicy?.name || t('monitoring.kubernetes.networkPolicy.detailTitle')"
    icon="carbon:locked"
  >
    <!-- Stats row -->
    <template
      v-if="selectedPolicy"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:status-resolved"
        :accent="selectedPolicy.status === 'active' ? 'success' : 'default'"
        :value-color="selectedPolicy.status === 'active' ? '#22c55e' : '#94a3b8'"
        :label="t('monitoring.kubernetes.shared.colStatus')"
        :value="selectedPolicy.status"
      />
      <TfoStatCard
        size="small"
        icon="carbon:rule"
        accent="info"
        value-color="#06b6d4"
        :label="t('monitoring.kubernetes.networkPolicy.colPolicyTypes')"
        :value="selectedPolicy.policyTypes"
      />
      <TfoStatCard
        size="small"
        icon="carbon:login"
        :accent="selectedPolicy.ingressRules > 0 ? 'primary' : 'default'"
        value-color="#6366f1"
        :label="t('monitoring.kubernetes.networkPolicy.colIngress')"
        :value="selectedPolicy.ingressRules"
      />
      <TfoStatCard
        size="small"
        icon="carbon:logout"
        :accent="selectedPolicy.egressRules > 0 ? 'warning' : 'default'"
        value-color="#f59e0b"
        :label="t('monitoring.kubernetes.networkPolicy.colEgress')"
        :value="selectedPolicy.egressRules"
      />
    </template>

    <!-- Body -->
    <template v-if="selectedPolicy">
      <!-- Status banner -->
      <div
        class="status-banner"
        :class="isActive ? 'is-success' : 'is-info'"
      >
        <TfoIcon
          :icon="isActive ? 'carbon:checkmark-filled' : 'carbon:information-filled'"
        />
        <span>
          <strong>{{ (selectedPolicy.status || "-").toUpperCase() }}</strong>
          · {{ selectedPolicy.name }}
        </span>
      </div>

      <!-- Policy Information -->
      <div class="detail-section">
        <TfoSectionLabel
          icon="carbon:information"
          :label="t('monitoring.kubernetes.networkPolicy.policyInfo')"
        />
        <TfoKeyValueColor :rows="policyInfoRows" />
      </div>

      <!-- Ingress Rules -->
      <div class="detail-section">
        <TfoSectionLabel
          icon="carbon:login"
          :label="t('monitoring.kubernetes.networkPolicy.ingressSection')"
        />
        <TfoKeyValueColor :rows="ingressRows" />
      </div>

      <!-- Egress Rules -->
      <div class="detail-section">
        <TfoSectionLabel
          icon="carbon:logout"
          :label="t('monitoring.kubernetes.networkPolicy.egressSection')"
        />
        <TfoKeyValueColor :rows="egressRows" />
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

    <!-- Footer -->
    <template
      v-if="selectedPolicy"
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

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/k8s-detail-status-banner.scss"></style>
