<script setup lang="ts">
// Recent SNMP traps / events table (compact) for the Network Overview page.
import { computed, h, ref } from "vue";
import { useI18n } from "vue-i18n";
import { NButton, NTag } from "naive-ui";
import type { TfoDataTableColumns } from "@/platform/components/tables/TfoDataTable.vue";
import {
  TfoSectionCard,
  TfoIcon,
  TfoSpinner,
  TfoEmptyState,
  TfoDataTable,
  TfoTableActions,
  timeCell,
} from "@/platform";
import type { NetworkTrap, TrapSeverity } from "@/api/network-monitoring";

interface Props {
  traps: NetworkTrap[];
  loading?: boolean;
}
defineProps<Props>();

const emit = defineEmits<{ "view-trap": [trap: NetworkTrap]; "view-all": [] }>();

const { t } = useI18n();
const collapsed = ref(false);

function severityType(s: TrapSeverity): "error" | "warning" | "info" | "default" {
  if (s === "critical" || s === "major") return "error";
  if (s === "minor" || s === "warning") return "warning";
  return "info";
}

const columns = computed(() => [
  {
    title: t("network.overview.events.columns.time"),
    subtitle: t("network.overview.events.columns.timeSub"),
    key: "timestamp",
    width: 170,
    render: (row) => timeCell(row.timestamp),
  },
  { title: t("network.overview.events.columns.device"), subtitle: t("network.overview.events.columns.deviceSub"), key: "deviceName", width: 140 },
  { title: t("network.overview.events.columns.trap"), subtitle: t("network.overview.events.columns.trapSub"), key: "trapName", width: 180 },
  {
    title: t("network.overview.events.columns.severity"),
    subtitle: t("network.overview.events.columns.severitySub"),
    key: "severity",
    width: 110,
    render: (row) =>
      h(NTag, { type: severityType(row.severity), size: "small", round: true }, () => row.severity),
  },
  { title: t("network.overview.events.columns.message"), subtitle: t("network.overview.events.columns.messageSub"), key: "message", ellipsis: { tooltip: true } },
  { title: t("network.overview.events.columns.count"), subtitle: t("network.overview.events.columns.countSub"), key: "count", width: 90, align: "center" },
  {
    title: t("network.shared.action"),
    key: "actions",
    width: 80,
    align: "center",
    render: (row) =>
      h(TfoTableActions, {
        actions: [{ key: "view", icon: "carbon:magnify", label: t("network.overview.events.viewTrap") }],
        onAction: (key: string) => {
          if (key === "view") emit("view-trap", row);
        },
      }),
  },
] as TfoDataTableColumns<NetworkTrap>);
</script>

<template>
  <TfoSectionCard :title="t('network.overview.events.title')" icon="carbon:event-schedule" accent="warning" v-model:collapsed="collapsed">
    <template #actions>
      <NButton size="small" ghost @click="emit('view-all')">
        <template #icon><TfoIcon icon="carbon:list" /></template>
        {{ t('network.overview.events.allTraps') }}
      </NButton>
    </template>
    <TfoSpinner v-if="loading" :label="t('network.overview.events.loading')" />
    <TfoEmptyState
      v-else-if="traps.length === 0"
      icon="carbon:event-schedule"
      :title="t('network.overview.events.emptyTitle')"
      :body="t('network.overview.events.emptyBody')"
    />
    <TfoDataTable
      v-else
      :columns="columns"
      :data="traps"
      :row-key="(row: NetworkTrap) => row.id"
      size="small"
      show-count
      :count-label="t('network.overview.events.countLabel')"
      exportable
      export-filename="network-events"
      clickable
      @row-click="(row: NetworkTrap) => emit('view-trap', row)"
    />
  </TfoSectionCard>
</template>
