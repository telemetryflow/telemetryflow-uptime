<script setup lang="ts">
// Device inventory datatable (NIC30001) — wrapped in ONE TfoSectionCard (R3).
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { useNetworkInfraColumns } from "../useNetworkInfraColumns";
import type { NicDevice } from "@/api/network-infrastructure";

const props = defineProps<{
  devices: NicDevice[];
  loading: boolean;
}>();

const emit = defineEmits<{ view: [device: NicDevice]; sensors: [device: NicDevice] }>();

const { t } = useI18n();
const collapsed = ref(false);

// Column widths: 220 + 150 + 150 + 160 + 130 + 200 + 100 (action) = 1110.
const columns = useNetworkInfraColumns(
  t,
  (device) => emit("view", device),
  (device) => emit("sensors", device),
);
</script>

<template>
  <TfoSectionCard
    :title="t('network.infrastructure.table.title')"
    :subtitle="t('network.infrastructure.table.subtitle')"
    icon="carbon:router"
    accent="primary"
    v-model:collapsed="collapsed"
  >
    <TfoDataTable
      :columns="columns"
      :data="props.devices"
      :loading="props.loading"
      :scroll-x="1110"
      size="small"
      show-count
      :count-label="t('network.infrastructure.table.countLabel')"
      searchable
      :search-placeholder="t('network.infrastructure.table.searchPlaceholder')"
      :search-columns="['name', 'ip', 'hostname', 'vendor', 'deviceType', 'status']"
      exportable
      export-filename="network-infrastructure-devices"
    />
  </TfoSectionCard>
</template>
