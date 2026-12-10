<script setup lang="ts">
import { useI18n } from "vue-i18n";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import type { DataTableColumn } from "naive-ui";
import type { RemediationPlan } from "@/types/ai-intelligence";

defineProps<{
  plans: RemediationPlan[];
  loading?: boolean;
  canWrite?: boolean;
  columns: DataTableColumn<RemediationPlan>[];
  paginationConfig?: object;
}>();

const emit = defineEmits<{ generate: [] }>();

const { t } = useI18n();
</script>

<template>
  <TfoDataTable
    :title="t('aiIntelligence.correctiveMaintenance.table.title')"
    icon="carbon:document-tasks"
    :columns="columns"
    :data="plans"
    :loading="loading"
    :pagination="paginationConfig"
    :row-key="(r: RemediationPlan) => r.id"
    show-count
    :count-label="t('aiIntelligence.correctiveMaintenance.table.countLabel')"
    exportable
    export-filename="ai-corrective-plans"
    empty-icon="document-tasks"
    :empty-title="t('aiIntelligence.correctiveMaintenance.table.emptyTitle')"
    :empty-description="t('aiIntelligence.correctiveMaintenance.table.emptyDescription')"
  >
    <template #actions>
      <TfoButton v-if="canWrite" variant="primary" size="sm" @click="emit('generate')">
        <template #icon-left><TfoIcon icon="carbon:add" :size="14" /></template>
        {{ t('aiIntelligence.correctiveMaintenance.actions.generatePlan') }}
      </TfoButton>
    </template>
  </TfoDataTable>
</template>
