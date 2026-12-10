<script setup lang="ts">
// Rule Analytics datatable (FWM30002) — wrapped in ONE TfoSectionCard (R3).
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import { useFirewallRuleColumns } from '../useFirewallRuleColumns';
import type { FwmRule } from '@/api/firewall-monitoring';

const props = defineProps<{ rules: FwmRule[]; loading: boolean }>();

const { t } = useI18n();
const columns = useFirewallRuleColumns(t);
const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    :title="t('network.firewall.rules.table.title')"
    :subtitle="t('network.firewall.rules.table.subtitle')"
    icon="carbon:rule"
    accent="primary"
    v-model:collapsed="collapsed"
  >
    <TfoDataTable
      :columns="columns"
      :data="props.rules"
      :loading="props.loading"
      :scroll-x="1200"
      size="small"
      :page-size="20"
      show-count
      :count-label="t('network.firewall.rules.table.countLabel')"
      searchable
      :search-placeholder="t('network.firewall.rules.table.searchPlaceholder')"
      :search-columns="['ruleName', 'source', 'destination', 'service', 'action']"
      exportable
      export-filename="firewall-rules"
    />
  </TfoSectionCard>
</template>
