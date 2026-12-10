<script setup lang="ts">
// CostRecommendationsSection — filters + savings-recommendations datatable.
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoDataTable,
  TfoBadge,
  TfoIcon,
  TfoTableActions,
  TfoFilterSection,
  TfoSelect,
} from "@/platform";
import { NButton } from "naive-ui";
import type { DataTableColumn } from "naive-ui";
import { usd } from "../useCloudCostData";
import type { CostRecommendation } from "@/types/ai-intelligence";

const props = defineProps<{
  recommendations: CostRecommendation[];
  loading?: boolean;
  canWrite?: boolean;
  filterCategory?: string;
  filterStatus?: string;
  totalCount?: number;
}>();

const emit = defineEmits<{
  "update:filter-category": [value: string | undefined];
  "update:filter-status": [value: string | undefined];
  "filter-apply": [];
  refresh: [];
  apply: [id: string];
  dismiss: [id: string];
  implement: [id: string];
}>();

const { t } = useI18n();

const filteredCount = computed(() => props.recommendations.length);
const displayTotalCount = computed(
  () => props.totalCount ?? props.recommendations.length,
);

const CATEGORY_OPTIONS = computed(() => [
  { label: t("aiIntelligence.cost.recommendations.category.all"), value: undefined },
  { label: t("aiIntelligence.cost.recommendations.category.rightsizing"), value: "rightsizing" },
  { label: t("aiIntelligence.cost.recommendations.category.commitment"), value: "commitment" },
  { label: t("aiIntelligence.cost.recommendations.category.waste"), value: "waste" },
  { label: t("aiIntelligence.cost.recommendations.category.architecture"), value: "architecture" },
  { label: t("aiIntelligence.cost.recommendations.category.storage"), value: "storage" },
  { label: t("aiIntelligence.cost.recommendations.category.network"), value: "network" },
  { label: t("aiIntelligence.cost.recommendations.category.scheduling"), value: "scheduling" },
]);

const STATUS_OPTIONS = computed(() => [
  { label: t("aiIntelligence.cost.recommendations.statusFilter.all"), value: undefined },
  { label: t("aiIntelligence.cost.recommendations.statusFilter.open"), value: "open" },
  { label: t("aiIntelligence.cost.recommendations.statusFilter.accepted"), value: "accepted" },
  { label: t("aiIntelligence.cost.recommendations.statusFilter.dismissed"), value: "dismissed" },
  { label: t("aiIntelligence.cost.recommendations.statusFilter.implemented"), value: "implemented" },
]);

const CATEGORY_VARIANT: Record<string, "info" | "success" | "warning" | "default"> = {
  rightsizing: "info",
  commitment: "info",
  waste: "warning",
  architecture: "default",
  storage: "default",
  network: "default",
  scheduling: "success",
};

const STATUS_VARIANT: Record<string, "info" | "success" | "warning" | "default"> = {
  open: "info",
  accepted: "success",
  dismissed: "default",
  implemented: "success",
};

const EFFORT_VARIANT: Record<string, "success" | "warning" | "error"> = {
  low: "success",
  medium: "warning",
  high: "error",
};

const columns = computed<DataTableColumn<CostRecommendation>[]>(() => [
  {
    title: t("aiIntelligence.cost.recommendations.columns.type"),
    subtitle: t("aiIntelligence.cost.recommendations.columns.typeSub"),
    key: "category",
    render: (row) =>
      h(
        TfoBadge,
        { variant: CATEGORY_VARIANT[row.category] ?? "default" },
        { default: () => row.category },
      ),
  },
  {
    title: t("aiIntelligence.cost.recommendations.columns.recommendation"),
    subtitle: t("aiIntelligence.cost.recommendations.columns.recommendationSub"),
    key: "title",
    render: (row) =>
      h("div", [
        h("div", { class: "font-medium" }, row.title),
        h(
          "div",
          { class: "text-xs text-gray-500" },
          row.resourceLabel ?? row.description ?? "—",
        ),
      ]),
  },
  {
    title: t("aiIntelligence.cost.recommendations.columns.currentOptimized"),
    subtitle: t("aiIntelligence.cost.recommendations.columns.currentOptimizedSub"),
    key: "currentMonthlyCost",
    align: "right",
    render: (row) =>
      row.currentMonthlyCost != null
        ? h("span", {}, [
            h("span", { class: "text-gray-500" }, usd(row.currentMonthlyCost)),
            " → ",
            h("span", { class: "font-medium" }, usd(row.optimizedMonthlyCost ?? 0)),
          ])
        : h("span", { class: "text-gray-400" }, "—"),
  },
  {
    title: t("aiIntelligence.cost.recommendations.columns.savings"),
    subtitle: t("aiIntelligence.cost.recommendations.columns.savingsSub"),
    key: "estimatedMonthlySavings",
    align: "right",
    render: (row) =>
      row.estimatedMonthlySavings
        ? h(
            "span",
            { style: "color:#10b981;font-weight:600" },
            `${usd(row.estimatedMonthlySavings)}/mo`,
          )
        : h("span", { class: "text-gray-400" }, "—"),
  },
  {
    title: t("aiIntelligence.cost.recommendations.columns.effort"),
    subtitle: t("aiIntelligence.cost.recommendations.columns.effortSub"),
    key: "effort",
    render: (row) =>
      row.effort
        ? h(
            TfoBadge,
            { variant: EFFORT_VARIANT[row.effort] },
            { default: () => row.effort },
          )
        : h("span", { class: "text-gray-400" }, "—"),
  },
  {
    title: t("aiIntelligence.cost.recommendations.columns.status"),
    subtitle: t("aiIntelligence.cost.recommendations.columns.statusSub"),
    key: "status",
    render: (row) =>
      h(
        TfoBadge,
        { variant: STATUS_VARIANT[row.status] ?? "default" },
        { default: () => row.status },
      ),
  },
  {
    title: t("aiIntelligence.cost.columns.action"),
    key: "actions",
    align: "center",
    unsortable: true,
    render: (row) => {
      if (!props.canWrite) return null;
      const actions: Array<{
        key: string;
        icon: string;
        label: string;
        variant?: "default" | "primary" | "danger";
      }> = [];
      if (row.status === "open")
        actions.push({ key: "apply", icon: "checkmark", label: "Apply", variant: "primary" });
      if (row.status === "accepted")
        actions.push({ key: "implement", icon: "checkmark-filled", label: "Mark implemented" });
      if (row.status === "open" || row.status === "accepted")
        actions.push({ key: "dismiss", icon: "close", label: "Dismiss", variant: "danger" });
      if (!actions.length) return null;
      return h(TfoTableActions, {
        actions,
        onAction: (key: string) => {
          if (key === "apply") emit("apply", row.id);
          else if (key === "implement") emit("implement", row.id);
          else if (key === "dismiss") emit("dismiss", row.id);
        },
      });
    },
  },
]);
</script>

<template>
  <TfoFilterSection :title="t('aiIntelligence.cost.recommendations.filters')" icon="carbon:filter">
    <template #actions>
      <TfoBadge :variant="filteredCount > 0 ? 'success' : 'error'">
        <span class="badge-number">{{ filteredCount }}</span>
        / {{ displayTotalCount }}
      </TfoBadge>
      <div class="filter-buttons">
        <NButton type="primary" size="small" @click="emit('filter-apply')">
          <template #icon><TfoIcon icon="carbon:checkmark" /></template>
          {{ t('common.apply') }}
        </NButton>
        <NButton ghost size="small" class="filter-btn-ghost" @click="emit('refresh')">
          <template #icon><TfoIcon icon="carbon:renew" /></template>
          {{ t('common.refresh') }}
        </NButton>
      </div>
    </template>
    <div class="flex gap-3">
      <TfoSelect
        :value="filterCategory"
        :options="CATEGORY_OPTIONS"
        :placeholder="t('aiIntelligence.cost.recommendations.categoryPlaceholder')"
        style="width: 180px"
        @update:value="emit('update:filter-category', $event)"
      />
      <TfoSelect
        :value="filterStatus"
        :options="STATUS_OPTIONS"
        :placeholder="t('aiIntelligence.cost.recommendations.statusPlaceholder')"
        style="width: 160px"
        @update:value="emit('update:filter-status', $event)"
      />
    </div>
  </TfoFilterSection>

  <TfoDataTable
    :title="t('aiIntelligence.cost.recommendations.tableTitle')"
    icon="carbon:recommend"
    :columns="columns"
    :data="recommendations"
    :loading="loading"
    :row-key="(r) => r.id"
    show-count
    :count-label="t('aiIntelligence.cost.recommendations.countLabel')"
    exportable
    export-filename="ai-cost-recommendations"
    empty-icon="recommend"
    :empty-title="t('aiIntelligence.cost.recommendations.emptyTitle')"
    :empty-description="t('aiIntelligence.cost.recommendations.emptyDescription')"
  />
</template>
