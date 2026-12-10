<script setup lang="ts">
// Recent alarms datatable (OTM30004) on the overview — wrapped in ONE
// TfoSectionCard (R3), TfoDataTable toolbar keeps search + export + count.
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import { useOtAlarmColumns } from '../useOtAlarmColumns';
import type { OtmAlarm } from '@/api/ot-monitoring';

const props = defineProps<{ alarms: OtmAlarm[]; loading: boolean }>();

const { t } = useI18n();
const columns = useOtAlarmColumns(t);
const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    :title="t('network.ot.recent.title')"
    :subtitle="t('network.ot.recent.subtitle')"
    icon="carbon:warning-alt"
    accent="primary"
    v-model:collapsed="collapsed"
  >
    <TfoDataTable
      :columns="columns"
      :data="props.alarms"
      :loading="props.loading"
      :scroll-x="1150"
      size="small"
      show-count
      :count-label="t('network.ot.alarms.countLabel')"
      searchable
      :search-placeholder="t('network.ot.alarms.searchPlaceholder')"
      :search-columns="['deviceName', 'tagName', 'alarmType', 'message', 'severity']"
      exportable
      export-filename="ot-recent-alarms"
    />
  </TfoSectionCard>
</template>
