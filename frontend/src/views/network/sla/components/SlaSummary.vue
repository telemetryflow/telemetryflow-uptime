<script setup lang="ts">
// SLA summary detail — colorful key/value breakdown of the queried device SLA.
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoKeyValueColor, type ColorKeyValueRow } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import { formatDuration } from "../useNetworkSlaData";
import type { NicDeviceSla } from "@/api/network-infrastructure";

const props = defineProps<{ sla: NicDeviceSla | null }>();

const { t } = useI18n();
const collapsed = ref(false);

const rows = computed<ColorKeyValueRow[]>(() => {
  const s = props.sla;
  if (!s) return [];
  return [
    {
      key: t("network.sla.summary.window"),
      value: `${s.windowFrom.slice(0, 10)} → ${s.windowTo.slice(0, 10)}`,
      icon: "carbon:calendar",
      iconColor: "#3b82f6",
      mono: true,
    },
    {
      key: t("network.sla.summary.uptime"),
      value: formatDuration(s.uptimeSeconds),
      icon: "carbon:checkmark-filled",
      iconColor: "#10b981",
      valueColor: "#10b981",
    },
    {
      key: t("network.sla.summary.downtime"),
      value: formatDuration(s.downtimeSeconds),
      icon: "carbon:warning-alt-filled",
      iconColor: "#f59e0b",
      valueColor: s.downtimeSeconds > 0 ? "#f59e0b" : undefined,
    },
    {
      key: t("network.sla.summary.target"),
      value: `${s.slaTarget}%`,
      icon: "carbon:meter",
      iconColor: "#8b5cf6",
    },
    {
      key: t("network.sla.summary.result"),
      value: s.breached ? t("network.sla.summary.breached") : t("network.sla.summary.met"),
      icon: s.breached ? "carbon:close-filled" : "carbon:checkmark-filled",
      iconColor: s.breached ? "#ef4444" : "#10b981",
      valueColor: s.breached ? "#ef4444" : "#10b981",
    },
  ];
});
</script>

<template>
  <TfoSectionCard
    :title="t('network.sla.summary.title')"
    icon="carbon:report"
    accent="primary"
    v-model:collapsed="collapsed"
  >
    <TfoKeyValueColor
      :rows="rows"
      :empty-text="t('network.sla.summary.empty')"
    />
  </TfoSectionCard>
</template>
