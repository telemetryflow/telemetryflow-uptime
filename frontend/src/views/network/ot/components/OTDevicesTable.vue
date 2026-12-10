<script setup lang="ts">
// OT Devices datatable (OTM30001) — wrapped in ONE TfoSectionCard (R3).
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import { useOtDeviceColumns } from '../useOtDeviceColumns';
import type { OtmDevice } from '@/api/ot-monitoring';

const props = defineProps<{ devices: OtmDevice[]; loading: boolean }>();

const { t } = useI18n();
const columns = useOtDeviceColumns(t);
const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    :title="t('network.ot.devices.title')"
    :subtitle="t('network.ot.devices.subtitle')"
    icon="carbon:chip"
    accent="primary"
    v-model:collapsed="collapsed"
  >
    <TfoDataTable
      :columns="columns"
      :data="props.devices"
      :loading="props.loading"
      :scroll-x="1130"
      size="small"
      :page-size="20"
      show-count
      :count-label="t('network.ot.devices.countLabel')"
      searchable
      :search-placeholder="t('network.ot.devices.searchPlaceholder')"
      :search-columns="['name', 'ipAddress', 'vendor', 'model', 'protocol']"
      exportable
      export-filename="ot-devices"
    />
  </TfoSectionCard>
</template>
