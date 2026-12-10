<script setup lang="ts">
// OT discovered-assets datatable (OTM30002) — wrapped in ONE TfoSectionCard (R3).
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import { useOtAssetColumns } from '../useOtAssetColumns';
import type { OtmAsset } from '@/api/ot-monitoring';

const props = defineProps<{ assets: OtmAsset[]; loading: boolean }>();

const { t } = useI18n();
const columns = useOtAssetColumns(t);
const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    :title="t('network.ot.assets.title')"
    :subtitle="t('network.ot.assets.subtitle')"
    icon="carbon:asset"
    accent="info"
    v-model:collapsed="collapsed"
  >
    <TfoDataTable
      :columns="columns"
      :data="props.assets"
      :loading="props.loading"
      :scroll-x="1000"
      size="small"
      :page-size="20"
      show-count
      :count-label="t('network.ot.assets.countLabel')"
      searchable
      :search-placeholder="t('network.ot.assets.searchPlaceholder')"
      :search-columns="['ipAddress', 'vendor', 'model', 'firmware', 'protocol']"
      exportable
      export-filename="ot-assets"
    />
  </TfoSectionCard>
</template>
