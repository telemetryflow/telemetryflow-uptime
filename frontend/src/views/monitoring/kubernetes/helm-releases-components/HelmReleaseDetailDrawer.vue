<script setup lang="ts">
// HelmReleaseDetailDrawer — right-side detail panel built on the shared
// TfoDetailPanel shell (same scheme as PodDetailDrawer: __head / __stats /
// __body / __foot). Key/value blocks use TfoKeyValueTable; raw JSON uses the
// shared TfoRawJson via HelmReleaseDetailRawJson. The Helm release row is a
// static mock shape (no events / trends), so those sections are omitted.
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { TfoButton } from "@/platform";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { ColorKeyValueRow } from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import { formatDateTime } from "@/utils/format";
import type { HelmReleaseRow } from "./types";

interface Props {
  show: boolean;
  release: HelmReleaseRow | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  "update:show": [value: boolean];
}>();

const { t } = useI18n();

// Raw JSON payload for TfoRawJsonSection (widen the typed row to a plain record).
const rawJsonData = computed<Record<string, unknown>>(
  () => (props.release ?? {}) as unknown as Record<string, unknown>,
);

// Bridge the parent's v-model:show with TfoDetailPanel's layout-store open
// state so the wiring matches PodDetailDrawer.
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

const statusMeta = computed(() => {
  const status = props.release?.status;
  switch (status) {
    case "deployed":
      return { accent: "success" as const, color: "#22c55e", icon: "carbon:checkmark-filled", label: t("monitoring.kubernetes.helmReleases.statusDeployed") };
    case "failed":
      return { accent: "error" as const, color: "#ef4444", icon: "carbon:close-filled", label: t("monitoring.kubernetes.helmReleases.statusFailed") };
    default:
      return { accent: "warning" as const, color: "#f59e0b", icon: "carbon:warning-alt-filled", label: t("monitoring.kubernetes.helmReleases.statusPending") };
  }
});

const releaseInfoRows = computed<ColorKeyValueRow[]>(() => {
  const r = props.release;
  if (!r) return [];
  return [
    { key: t("monitoring.kubernetes.helmReleases.colName"), value: r.name, icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t("monitoring.kubernetes.shared.colNamespace"), value: r.namespace, icon: "carbon:box", iconColor: "#14b8a6" },
    { key: t("monitoring.kubernetes.shared.colStatus"), value: statusMeta.value.label, icon: "carbon:pulse", iconColor: statusMeta.value.color, valueColor: statusMeta.value.color },
    { key: t("monitoring.kubernetes.helmReleases.colChart"), value: r.chart, icon: "carbon:chart-treemap", iconColor: "#06b6d4", mono: true },
    { key: t("monitoring.kubernetes.helmReleases.colVersion"), value: r.version, icon: "carbon:version", iconColor: "#8b5cf6", mono: true },
    { key: t("monitoring.kubernetes.helmReleases.colAppVersion"), value: r.appVersion, icon: "carbon:application-version", iconColor: "#6366f1", mono: true },
    { key: t("monitoring.kubernetes.helmReleases.colUpdated"), value: formatDateTime(r.updated), icon: "carbon:time", iconColor: "#94a3b8", mono: true },
  ];
});

const notesRows = computed<ColorKeyValueRow[]>(() => {
  const r = props.release;
  if (!r) return [];
  return [
    { key: t("monitoring.kubernetes.helmReleases.colNotes"), value: r.notes, icon: "carbon:document", iconColor: "#f59e0b" },
  ];
});
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('monitoring.kubernetes.helmReleases.detailTitle')"
    icon="carbon:cube"
  >
    <!-- Stats row -->
    <template
      v-if="release"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:status-resolved"
        :accent="statusMeta.accent"
        :value-color="statusMeta.color"
        :label="t('monitoring.kubernetes.shared.colStatus')"
        :value="statusMeta.label"
      />
      <TfoStatCard
        size="small"
        icon="carbon:chart-treemap"
        accent="info"
        value-color="#06b6d4"
        :label="t('monitoring.kubernetes.helmReleases.colChart')"
        :value="release.chart"
      />
      <TfoStatCard
        size="small"
        icon="carbon:tag"
        accent="primary"
        value-color="#8b5cf6"
        :label="t('monitoring.kubernetes.helmReleases.colVersion')"
        :value="release.version"
      />
      <TfoStatCard
        size="small"
        icon="carbon:container-registry"
        accent="info"
        value-color="#3b82f6"
        :label="t('monitoring.kubernetes.shared.colNamespace')"
        :value="release.namespace"
      />
    </template>

    <!-- Body -->
    <template v-if="release">
      <!-- Status Banner -->
      <div
        class="status-banner"
        :class="release.status"
      >
        <TfoIcon :icon="statusMeta.icon" />
        <span><strong>{{ statusMeta.label }}</strong> - {{ release.name }}</span>
      </div>

      <!-- Release Information -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.helmReleases.releaseInfoSection')"
        icon="carbon:information"
        :rows="releaseInfoRows"
      />

      <!-- Notes -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.helmReleases.notesSection')"
        icon="carbon:document"
        :rows="notesRows"
      />

      <!-- Raw JSON -->
      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('monitoring.kubernetes.helmReleases.rawJsonTitle')"
        :title="t('monitoring.kubernetes.shared.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <!-- Footer -->
    <template
      v-if="release"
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

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/HelmReleaseDetailDrawer.scss"></style>
