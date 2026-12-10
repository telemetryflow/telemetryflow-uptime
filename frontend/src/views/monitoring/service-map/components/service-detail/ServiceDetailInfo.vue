<script setup lang="ts">
// Async-loaded section of ServiceDetailPanel: status banner + service info.
// Info rows use the GLOBAL standard TfoKeyValueColor (never a hand-rolled
// info-table) — colorful svg icons + label colors, mono values for codes,
// and the status NTag preserved via the #value-status slot.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { TfoSectionLabel } from "@/platform";
import type { ServiceNode } from "@/api/service-map";
import { formatDateTime } from "@/utils/format";
import { serviceStatusStyle, statusTagType } from "./serviceDetailShared";

const props = defineProps<{
  service: ServiceNode;
}>();

const { t } = useI18n();

const serviceStatus = computed(() => serviceStatusStyle(props.service.status));

function formatTimestamp(ts: number): string {
  return formatDateTime(ts);
}

// TfoKeyValueColor rows — APM service identity context
const infoRows = computed(() => [
  {
    key: t("monitoring.serviceMap.info.name"),
    value: props.service.name,
    icon: "carbon:string-text",
    iconColor: "#3b82f6",
    mono: true,
  },
  {
    key: t("monitoring.serviceMap.info.displayName"),
    value: props.service.displayName,
    icon: "carbon:text-annotation-toggle",
    iconColor: "#06b6d4",
  },
  {
    key: t("monitoring.serviceMap.info.status"),
    slot: "status",
    icon: "carbon:status-change",
    iconColor: serviceStatus.value.color,
  },
  {
    key: t("monitoring.serviceMap.info.type"),
    value: props.service.type,
    icon: "carbon:category",
    iconColor: "#8b5cf6",
    mono: true,
  },
  {
    key: t("monitoring.serviceMap.info.version"),
    value: props.service.version,
    icon: "carbon:version",
    iconColor: "#22c55e",
    mono: true,
  },
  {
    key: t("monitoring.serviceMap.info.namespace"),
    value: props.service.namespace,
    icon: "carbon:cloud-app",
    iconColor: "#f59e0b",
    mono: true,
  },
  {
    key: t("monitoring.serviceMap.info.environment"),
    value: props.service.environment,
    icon: "carbon:earth",
    iconColor: "#10b981",
    mono: true,
  },
  {
    key: t("monitoring.serviceMap.info.language"),
    value: props.service.language,
    icon: "carbon:code",
    iconColor: "#f472b6",
    mono: true,
  },
  {
    key: t("monitoring.serviceMap.info.framework"),
    value: props.service.framework,
    icon: "carbon:layers",
    iconColor: "#a78bfa",
    mono: true,
  },
  {
    key: t("monitoring.serviceMap.info.owner"),
    value: props.service.owner,
    icon: "carbon:user-avatar",
    iconColor: "#64748b",
    mono: true,
  },
  {
    key: t("monitoring.serviceMap.info.instances"),
    value: props.service.instances,
    icon: "carbon:virtual-machine",
    iconColor: "#0ea5e9",
  },
  {
    key: t("monitoring.serviceMap.info.lastSeen"),
    value: formatTimestamp(props.service.lastSeenAt),
    icon: "carbon:time",
    iconColor: "#94a3b8",
    mono: true,
  },
]);
</script>

<template>
  <!-- Status Banner -->
  <div
    class="status-banner"
    :style="{
      backgroundColor: serviceStatus.bg,
      color: serviceStatus.color,
      borderColor: serviceStatus.borderColor,
    }"
  >
    <TfoIcon :icon="serviceStatus.icon" />
    <span><strong>{{ service.status.toUpperCase() }}</strong> - {{ service.displayName }}</span>
  </div>

  <!-- Service Information -->
  <div class="detail-section">
    <TfoSectionLabel icon="carbon:information" :label="t('monitoring.serviceMap.info.title')" :count="infoRows.length" />
    <TfoKeyValueColor
      :rows="infoRows"
    >
      <!-- Status keeps its semantic NTag (never flattened to plain text) -->
      <template #value-status>
        <NTag
          :type="statusTagType(service.status)"
          size="small"
          round
        >
          {{ service.status }}
        </NTag>
      </template>
    </TfoKeyValueColor>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/service-map/components/ServiceDetailPanel.scss"></style>
