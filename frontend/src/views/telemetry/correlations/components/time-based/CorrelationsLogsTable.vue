<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { TfoDataTable } from "@/platform";
import type { DataTableColumns } from "naive-ui";
import type { LogRecord } from "@/types";

interface Props {
  columns: DataTableColumns<LogRecord>;
  data: LogRecord[];
  loading: boolean;
}

withDefaults(defineProps<Props>(), { loading: false });

const { t } = useI18n();
</script>

<template>
  <TfoDataTable
    :title="t('telemetry.correlations.logs')"
    :columns="columns"
    :data="data"
    :loading="loading"
    :row-key="(row: LogRecord) => row.id"
    :scroll-x="900"
    :pagination="{ pageSize: 20, showSizePicker: true, pageSizes: [10, 20, 50, 100, 200, 500, 1000, 10000] }"
    empty-icon="document"
    :empty-title="t('telemetry.correlations.noLogsInRange')"
  />
</template>
