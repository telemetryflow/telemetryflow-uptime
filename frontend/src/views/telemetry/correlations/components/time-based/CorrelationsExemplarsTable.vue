<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { TfoDataTable } from "@/platform";
import type { DataTableColumns } from "naive-ui";

interface Props {
  columns: DataTableColumns<any>;
  data: any[];
  loading: boolean;
}

withDefaults(defineProps<Props>(), { loading: false });

const { t } = useI18n();
</script>

<template>
  <TfoDataTable
    :title="t('telemetry.correlations.exemplars')"
    :columns="columns"
    :data="data"
    :loading="loading"
    :row-key="(row: any) => row.id"
    :scroll-x="800"
    :pagination="{ pageSize: 20, showSizePicker: true, pageSizes: [10, 20, 50, 100, 200, 500, 1000, 10000] }"
    empty-icon="link"
    :empty-title="t('telemetry.correlations.noExemplarsInRange')"
  />
</template>
