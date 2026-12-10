<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { TfoDataTable } from "@/platform";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { NInput, NButton } from "naive-ui";
import type { DataTableColumns } from "naive-ui";

interface Props {
  columns: DataTableColumns<any>;
  data: any[];
  loading: boolean;
  traceIdInput: string;
}

const props = withDefaults(defineProps<Props>(), { loading: false });
const { t } = useI18n();
const emit = defineEmits<{
  "update:trace-id-input": [value: string];
  search: [];
}>();
</script>

<template>
  <TfoDataTable
    :title="t('telemetry.correlations.correlatedTraces')"
    icon="carbon:flow"
    :columns="columns"
    :data="data"
    :loading="loading"
    :row-key="(row: any) => row.traceId"
    :scroll-x="1200"
    striped
    exportable
    export-filename="correlated-traces"
    show-count
    :count-label="t('telemetry.correlations.traces')"
    empty-icon="chart--line"
    :empty-title="t('telemetry.correlations.noCorrelatedTraces')"
    :empty-description="t('telemetry.correlations.tryAdjustingSearch')"
  >
    <template #actions>
      <NInput
        :value="props.traceIdInput"
        :placeholder="t('telemetry.correlations.searchByTraceId')"
        clearable
        size="small"
        style="max-width: 280px"
        @update:value="emit('update:trace-id-input', $event)"
        @keydown.enter="emit('search')"
      >
        <template #prefix>
          <TfoIcon icon="magnify" :size="14" />
        </template>
      </NInput>
      <NButton
        size="small"
        type="primary"
        @click="emit('search')"
      >
        <template #icon>
          <TfoIcon icon="search" :size="14" />
        </template>
        {{ t('telemetry.correlations.findTrace') }}
      </NButton>
    </template>
  </TfoDataTable>
</template>
