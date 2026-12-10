<script setup lang="ts">
// Recent threats datatable (FWM30001) — wrapped in ONE TfoSectionCard (R3).
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import { useFirewallThreatColumns } from '../useFirewallThreatColumns';
import type { FwmThreat } from '@/api/firewall-monitoring';

const props = defineProps<{ threats: FwmThreat[]; loading: boolean }>();

const { t } = useI18n();
const columns = useFirewallThreatColumns(t);
const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    :title="t('network.firewall.ops.recent.title')"
    :subtitle="t('network.firewall.ops.recent.subtitle')"
    icon="carbon:warning"
    accent="error"
    v-model:collapsed="collapsed"
  >
    <TfoDataTable
      :columns="columns"
      :data="props.threats"
      :loading="props.loading"
      :scroll-x="1210"
      size="small"
      show-count
      :count-label="t('network.firewall.feed.countLabel')"
      searchable
      :search-placeholder="t('network.firewall.feed.searchPlaceholder')"
      :search-columns="['threatName', 'threatType', 'srcIp', 'dstIp', 'mitreTechnique', 'severity']"
      exportable
      export-filename="firewall-recent-threats"
    />
  </TfoSectionCard>
</template>
