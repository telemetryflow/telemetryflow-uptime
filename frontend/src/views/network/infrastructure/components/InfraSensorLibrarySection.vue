<script setup lang="ts">
// Sensor library catalog grouped by category, wrapped in a single TfoSectionCard.
// Each sensor is a standard clickable grid card (TfoDataGridCard → .tfo-grid-card
// is-clickable), not a plain TfoCard, for the dashboard-standard look.
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import {
  TfoBadge,
  TfoIcon,
  TfoEmptyState,
  TfoDataGridCard,
  type ColorKeyValueRow,
} from "@/platform";
import type { NicSensorType } from "@/api/network-infrastructure";

defineProps<{
  groups: { category: string; sensors: NicSensorType[] }[];
  loading: boolean;
}>();

const { t } = useI18n();
const collapsed = ref(false);

// Build the Unit / Warning / Critical / Vendors key-value rows for a sensor card.
function sensorRows(sensor: NicSensorType): ColorKeyValueRow[] {
  const rows: ColorKeyValueRow[] = [
    {
      key: t("network.infrastructure.sensors.unit"),
      value: sensor.unit,
      icon: "carbon:ruler",
      iconColor: "#3b82f6",
      mono: true,
    },
  ];
  if (sensor.defaultThresholds.warning != null) {
    rows.push({
      key: t("network.infrastructure.sensors.warning"),
      value: String(sensor.defaultThresholds.warning),
      icon: "carbon:warning-alt",
      iconColor: "#f59e0b",
      valueColor: "#f59e0b",
    });
  }
  if (sensor.defaultThresholds.critical != null) {
    rows.push({
      key: t("network.infrastructure.sensors.critical"),
      value: String(sensor.defaultThresholds.critical),
      icon: "carbon:error-outline",
      iconColor: "#ef4444",
      valueColor: "#ef4444",
    });
  }
  rows.push({
    key: t("network.infrastructure.sensors.vendors"),
    value: sensor.vendors.join(", "),
    icon: "carbon:enterprise",
    iconColor: "#64748b",
  });
  return rows;
}
</script>

<template>
  <TfoSectionCard
    :title="t('network.infrastructure.sensors.title')"
    :subtitle="t('network.infrastructure.sensors.subtitle')"
    icon="carbon:meter"
    accent="teal"
    v-model:collapsed="collapsed"
  >
    <div
      v-if="!loading && groups.length"
      class="flex flex-col gap-6"
    >
      <div
        v-for="group in groups"
        :key="group.category"
        class="flex flex-col gap-3"
      >
        <div class="flex items-center gap-2 font-600">
          <TfoIcon
            icon="carbon:category"
            :size="15"
            color="#0d9488"
          />
          <span>{{ group.category }}</span>
          <TfoBadge variant="info">{{ group.sensors.length }}</TfoBadge>
        </div>

        <div class="grid grid--3">
          <TfoDataGridCard
            v-for="sensor in group.sensors"
            :key="sensor.key"
            icon="carbon:meter"
            icon-color="#0d9488"
            :title="sensor.name"
            :tags="[sensor.protocol]"
            :rows="sensorRows(sensor)"
          />
        </div>
      </div>
    </div>

    <TfoEmptyState
      v-else-if="!loading"
      icon="carbon:meter"
      :title="t('network.infrastructure.sensors.empty')"
    />
  </TfoSectionCard>
</template>
