<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { TfoDataTable } from "@/platform";

const { t } = useI18n();
import type { Exemplar } from "@/types";
import type { DataTableColumns } from "naive-ui";

interface Props {
  columns: DataTableColumns<Exemplar>;
  data: Exemplar[];
  loading?: boolean;
}

withDefaults(defineProps<Props>(), {
  loading: false,
  data: () => [],
});
</script>

<template>
  <TfoDataTable
    :title="t('telemetry.exemplars.records')"
    :columns="columns"
    :data="data"
    :loading="loading"
    :row-key="(row: Exemplar) => row.id"
    exportable
    export-filename="exemplars"
    show-count
    :count-label="t('telemetry.exemplars.countLabel')"
    empty-icon="link"
    :empty-title="t('telemetry.exemplars.noExemplars')"
    :empty-description="t('telemetry.exemplars.noExemplarsDesc')"
    searchable
    :search-placeholder="t('telemetry.exemplars.searchPlaceholder')"
    :scroll-x="1200"
  />
</template>
