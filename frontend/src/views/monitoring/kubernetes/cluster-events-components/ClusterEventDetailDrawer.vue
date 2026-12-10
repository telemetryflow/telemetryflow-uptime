<script setup lang="ts">
// ClusterEventDetailDrawer — right-side detail panel for a single Kubernetes
// cluster event, built on the shared TfoDetailPanel shell (same scheme as
// PodDetailDrawer). An Event has no sub-events, so this drawer is purely
// key/value blocks (TfoKeyValueColor) + a raw-JSON section. No trends, no
// ResourceEventsSection.
import { computed, defineComponent, watch } from "vue";
import { useI18n } from "vue-i18n";
import { timeCell } from "@/platform";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import type { ColorKeyValueRow } from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import { TfoButton } from "@/platform";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";

export interface ClusterEventRow {
  id: string;
  lastSeen: number;
  type: "warning" | "normal" | "error";
  reason: string;
  object: string;
  namespace: string;
  message: string;
  count: number;
}

interface Props {
  show: boolean;
  event: ClusterEventRow | null;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  "update:show": [value: boolean];
}>();

const { t } = useI18n();

// Bridge v-model:show with TfoDetailPanel's layout-store open state, mirroring
// PodDetailDrawer's wiring.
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

const isWarning = computed(
  () => props.event?.type === "warning" || props.event?.type === "error",
);

// Derive kind + name from "kind/name" object string (e.g. "pod/api-gateway-7d9").
const objectKind = computed(() => {
  const o = props.event?.object ?? "";
  return o.includes("/") ? o.split("/")[0] : "";
});
const objectName = computed(() => {
  const o = props.event?.object ?? "";
  return o.includes("/") ? o.split("/").slice(1).join("/") : o;
});

const eventInfoRows = computed<ColorKeyValueRow[]>(() => {
  const e = props.event;
  if (!e) return [];
  return [
    {
      key: t("monitoring.kubernetes.clusterEvents.colType"),
      value: isWarning.value
        ? t("monitoring.kubernetes.clusterEvents.typeWarning")
        : t("monitoring.kubernetes.clusterEvents.typeNormal"),
      icon: isWarning.value ? "carbon:warning-alt" : "carbon:checkmark-outline",
      iconColor: isWarning.value ? "#f59e0b" : "#22c55e",
      valueColor: isWarning.value ? "#f59e0b" : "#22c55e",
    },
    { key: t("monitoring.kubernetes.clusterEvents.colReason"), value: e.reason, icon: "carbon:reminder", iconColor: "#06b6d4" },
    { key: t("monitoring.kubernetes.clusterEvents.colMessage"), value: e.message, icon: "carbon:chat", iconColor: "#8b5cf6" },
    { key: t("monitoring.kubernetes.clusterEvents.colCount"), value: e.count, icon: "carbon:repeat", iconColor: e.count > 1 ? "#f59e0b" : "#94a3b8", mono: true },
  ];
});

// Raw JSON payload for TfoRawJsonSection (widen the typed row to a plain record).
const rawJsonData = computed<Record<string, unknown>>(
  () => (props.event ?? {}) as unknown as Record<string, unknown>,
);

const timingRows = computed<ColorKeyValueRow[]>(() => {
  const e = props.event;
  if (!e) return [];
  return [
    {
      key: t("monitoring.kubernetes.clusterEvents.colLastSeen"),
      icon: "carbon:time",
      iconColor: "#94a3b8",
      slot: "lastSeen",
    },
  ];
});

const involvedObjectRows = computed<ColorKeyValueRow[]>(() => {
  const e = props.event;
  if (!e) return [];
  return [
    { key: t("monitoring.kubernetes.clusterEvents.detailKind"), value: objectKind.value || "—", icon: "carbon:cube", iconColor: "#6366f1" },
    { key: t("monitoring.kubernetes.clusterEvents.detailName"), value: objectName.value, icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t("monitoring.kubernetes.shared.namespace"), value: e.namespace, icon: "carbon:box", iconColor: "#14b8a6" },
  ];
});

// Functional wrapper so timeCell()'s VNode renders inside the template.
const LastSeenCell = defineComponent({
  name: "LastSeenCell",
  setup: () => () => timeCell(props.event?.lastSeen ?? 0),
});
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('monitoring.kubernetes.clusterEvents.detailTitle')"
    icon="carbon:event-schedule"
  >
    <!-- Stats row -->
    <template
      v-if="event"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:warning-alt"
        :accent="isWarning ? 'warning' : 'success'"
        :value-color="isWarning ? '#f59e0b' : '#22c55e'"
        :label="t('monitoring.kubernetes.clusterEvents.colType')"
        :value="isWarning ? t('monitoring.kubernetes.clusterEvents.typeWarning') : t('monitoring.kubernetes.clusterEvents.typeNormal')"
      />
      <TfoStatCard
        size="small"
        icon="carbon:reminder"
        accent="info"
        value-color="#06b6d4"
        :label="t('monitoring.kubernetes.clusterEvents.colReason')"
        :value="event.reason"
      />
      <TfoStatCard
        size="small"
        icon="carbon:repeat"
        :accent="event.count > 1 ? 'warning' : 'success'"
        :value-color="event.count > 1 ? '#f59e0b' : '#22c55e'"
        :label="t('monitoring.kubernetes.clusterEvents.colCount')"
        :value="event.count"
      />
      <TfoStatCard
        size="small"
        icon="carbon:container-registry"
        accent="info"
        value-color="#8b5cf6"
        :label="t('monitoring.kubernetes.shared.namespace')"
        :value="event.namespace"
      />
    </template>

    <!-- Body -->
    <template v-if="event">
      <!-- Status Banner -->
      <div
        class="status-banner"
        :class="isWarning ? 'warning' : 'normal'"
      >
        <TfoIcon
          :icon="isWarning ? 'carbon:warning-alt-filled' : 'carbon:checkmark-filled'"
        />
        <span><strong>{{ event.reason }}</strong> - {{ event.object }}</span>
      </div>

      <!-- Event Information -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.clusterEvents.detailEventInfo')"
        icon="carbon:information"
        :rows="eventInfoRows"
      />

      <!-- Involved Object -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.clusterEvents.detailInvolvedObject')"
        icon="carbon:container-registry"
        :rows="involvedObjectRows"
      />

      <!-- Timing -->
      <TfoKeyValueColor
        :title="t('monitoring.kubernetes.clusterEvents.detailTiming')"
        icon="carbon:time"
        :rows="timingRows"
      >
        <template #value-lastSeen>
          <LastSeenCell />
        </template>
      </TfoKeyValueColor>

      <!-- Raw JSON -->
      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('monitoring.kubernetes.clusterEvents.rawJsonTitle')"
        :title="t('monitoring.kubernetes.shared.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <!-- Footer -->
    <template
      v-if="event"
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

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/ClusterEventDetailDrawer.scss"></style>
