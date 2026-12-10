<script setup lang="ts">
// OT Tag Browser datatable (OTM30003) — wrapped in ONE TfoSectionCard (R3).
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import { useOtTagColumns } from '../useOtTagColumns';
import type { OtmTag } from '@/api/ot-monitoring';

const props = defineProps<{ tags: OtmTag[]; loading: boolean }>();

const { t } = useI18n();
const columns = useOtTagColumns(t);
const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    :title="t('network.ot.tags.title')"
    :subtitle="t('network.ot.tags.subtitle')"
    icon="carbon:tag"
    accent="info"
    v-model:collapsed="collapsed"
  >
    <TfoDataTable
      :columns="columns"
      :data="props.tags"
      :loading="props.loading"
      :scroll-x="920"
      size="small"
      :page-size="25"
      show-count
      :count-label="t('network.ot.tags.countLabel')"
      searchable
      :search-placeholder="t('network.ot.tags.searchPlaceholder')"
      :search-columns="['tagName', 'address', 'dataType']"
      exportable
      export-filename="ot-tags"
    />
  </TfoSectionCard>
</template>
