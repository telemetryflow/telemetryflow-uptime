<script setup lang="ts">
// CostByServiceTable — cost-by-service breakdown for the current period.
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { TfoDataTable, TfoBadge } from "@/platform";
import type { DataTableColumn } from "naive-ui";

interface ServiceRow {
  id: string;
  serviceName: string;
  provider: string;
  totalCostUsd: number;
  displayCost: string;
  sharePct: number;
}

defineProps<{ rows: ServiceRow[]; loading?: boolean }>();

const { t } = useI18n();

const columns = computed<DataTableColumn<ServiceRow>[]>(() => [
  {
    title: t("aiIntelligence.cost.byService.columns.service"),
    subtitle: t("aiIntelligence.cost.byService.columns.serviceSub"),
    key: "serviceName",
    render: (row) => h("span", { class: "font-medium" }, row.serviceName),
  },
  {
    title: t("aiIntelligence.cost.accounts.columns.provider"),
    subtitle: t("aiIntelligence.cost.accounts.columns.providerSub"),
    key: "provider",
    render: (row) =>
      h(TfoBadge, { variant: "info" }, { default: () => row.provider.toUpperCase() }),
  },
  {
    title: t("aiIntelligence.cost.byService.columns.cost"),
    subtitle: t("aiIntelligence.cost.byService.columns.costSub"),
    key: "totalCostUsd",
    align: "right",
    render: (row) => h("span", { class: "font-semibold" }, row.displayCost),
  },
  {
    title: t("aiIntelligence.cost.byService.columns.share"),
    subtitle: t("aiIntelligence.cost.byService.columns.shareSub"),
    key: "sharePct",
    align: "right",
    render: (row) => `${row.sharePct}%`,
  },
]);
</script>

<template>
  <TfoDataTable
    :title="t('aiIntelligence.cost.byService.title')"
    icon="carbon:cloud-services"
    :columns="columns"
    :data="rows"
    :loading="loading"
    :row-key="(r) => r.id"
    show-count
    :count-label="t('aiIntelligence.cost.byService.countLabel')"
    exportable
    export-filename="ai-cost-by-service"
    empty-icon="cloud"
    :empty-title="t('aiIntelligence.cost.byService.empty.title')"
    :empty-description="t('aiIntelligence.cost.byService.empty.description')"
  />
</template>
