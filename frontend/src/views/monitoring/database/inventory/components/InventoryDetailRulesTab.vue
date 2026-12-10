<script setup lang="ts">
/**
 * InventoryDetailRulesTab — Monitoring rules datatable tab.
 */
import { useI18n } from 'vue-i18n';
import { TfoSectionCard } from '@/platform';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import type { DataTableColumns } from 'naive-ui';
import type {
  DatabaseInstanceDetail,
  MonitoringRule,
} from '@/types/db-monitoring-inventory';

defineProps<{
  instance: DatabaseInstanceDetail;
  ruleColumns: DataTableColumns<MonitoringRule>;
}>();

const { t } = useI18n();
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.database.inventory.monitoringRules')"
    icon="carbon:rule"
  >
    <template #actions>
      <span class="section-badge badge-info">
        <span class="badge-number">{{ instance.rules?.length || 0 }}</span>
        {{ t('monitoring.database.inventory.rulesLower') }}
      </span>
    </template>
    <div class="table-content">
      <TfoDataTable
        :title="t('monitoring.database.inventory.monitoringRules')"
        icon="carbon:rule"
        show-count
        :count-label="t('monitoring.database.shared.records')"
        searchable
        :search-placeholder="t('monitoring.database.inventory.rulesSearchPlaceholder')"
        exportable
        export-filename="inventory-inventory-detail-rules-tab"
        :scroll-x="790"
        :columns="ruleColumns"
        :data="instance.rules || []"
      />
    </div>
  </TfoSectionCard>
</template>
