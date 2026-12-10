<script setup lang="ts">
// CostBudgetsSection — budgets datatable (with utilization bar) + create/edit modal.
import { computed, h, ref } from "vue";
import { useI18n } from "vue-i18n";
import { NProgress } from "naive-ui";
import {
  TfoDataTable,
  TfoBadge,
  TfoTableActions,
  TfoButton,
  TfoModal,
  TfoForm,
  TfoFormItem,
  TfoTextInput,
  TfoInputNumber,
  TfoSelect,
  TfoVerticalTabs,
  timeCell,
} from "@/platform";
import { NSpace, type DataTableColumn } from "naive-ui";
import { usd } from "../useCloudCostData";
import { spendPercent } from "../useCostBudgetsData";
import type { CostBudget } from "@/types/ai-intelligence";

const props = defineProps<{
  budgets: CostBudget[];
  loading?: boolean;
  canWrite?: boolean;
  showModal: boolean;
  editingId: string | null;
  // Loosely typed: bound directly to naive-ui form controls via v-model.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  formModel: Record<string, any>;
}>();

const emit = defineEmits<{
  "update:show-modal": [value: boolean];
  create: [];
  edit: [budget: CostBudget];
  save: [];
  remove: [id: string];
}>();

const { t } = useI18n();

// Vertical-tab form groups (TFO form standard).
type BudgetFormTab = "general" | "budget";
const activeFormTab = ref<BudgetFormTab>("general");
const formTabs = computed<{ key: BudgetFormTab; label: string; icon: string }[]>(() => [
  { key: "general", label: t("aiIntelligence.cost.accounts.form.tabs.general"), icon: "carbon:settings" },
  { key: "budget", label: t("aiIntelligence.cost.budgets.form.tabs.budget"), icon: "carbon:money" },
]);
const formTabDescriptions = computed<Record<BudgetFormTab, string>>(() => ({
  general: t("aiIntelligence.cost.budgets.form.desc.general"),
  budget: t("aiIntelligence.cost.budgets.form.desc.budget"),
}));

const PERIOD_OPTIONS = computed(() => [
  { label: t("aiIntelligence.cost.budgets.period.daily"), value: "daily" },
  { label: t("aiIntelligence.cost.budgets.period.weekly"), value: "weekly" },
  { label: t("aiIntelligence.cost.budgets.period.monthly"), value: "monthly" },
  { label: t("aiIntelligence.cost.budgets.period.quarterly"), value: "quarterly" },
  { label: t("aiIntelligence.cost.budgets.period.annual"), value: "annual" },
]);

const STATUS_VARIANT: Record<string, "success" | "warning" | "error"> = {
  ok: "success",
  warning: "warning",
  critical: "error",
};

const PROGRESS_STATUS: Record<string, "success" | "warning" | "error"> = {
  ok: "success",
  warning: "warning",
  critical: "error",
};

const columns = computed<DataTableColumn<CostBudget>[]>(() => [
  {
    title: t("aiIntelligence.cost.budgets.columns.budget"),
    subtitle: t("aiIntelligence.cost.budgets.columns.budgetSub"),
    key: "name",
    render: (row) =>
      h("div", [
        h("div", { class: "font-medium" }, row.name),
        h("div", { class: "text-xs text-gray-500 capitalize" }, row.period),
      ]),
  },
  {
    title: t("aiIntelligence.cost.budgets.columns.amount"),
    subtitle: t("aiIntelligence.cost.budgets.columns.amountSub"),
    key: "amount",
    align: "right",
    render: (row) => `${row.currency} ${Number(row.amount).toLocaleString()}`,
  },
  {
    title: t("aiIntelligence.cost.budgets.columns.utilization"),
    subtitle: t("aiIntelligence.cost.budgets.columns.utilizationSub"),
    key: "currentSpend",
    unsortable: true,
    render: (row) =>
      h("div", { style: "width: 180px" }, [
        h("div", { class: "flex justify-between text-xs mb-1" }, [
          h("span", {}, usd(row.currentSpend)),
          h("span", {}, `${spendPercent(row)}%`),
        ]),
        h(NProgress, {
          type: "line",
          percentage: spendPercent(row),
          status: PROGRESS_STATUS[row.status],
          showIndicator: false,
          height: 6,
        }),
      ]),
  },
  {
    title: t("aiIntelligence.cost.budgets.columns.status"),
    subtitle: t("aiIntelligence.cost.budgets.columns.statusSub"),
    key: "status",
    render: (row) =>
      h(
        TfoBadge,
        { variant: STATUS_VARIANT[row.status] },
        { default: () => row.status.toUpperCase() },
      ),
  },
  {
    title: t("aiIntelligence.cost.budgets.columns.evaluated"),
    subtitle: t("aiIntelligence.cost.budgets.columns.evaluatedSub"),
    key: "lastEvaluatedAt",
    render: (row) => timeCell(row.lastEvaluatedAt),
  },
  {
    title: t("aiIntelligence.cost.columns.action"),
    key: "actions",
    align: "center",
    unsortable: true,
    render: (row) =>
      h(TfoTableActions, {
        actions: [
          { key: "edit", icon: "edit", label: t("aiIntelligence.cost.actions.edit"), disabled: !props.canWrite },
          {
            key: "delete",
            icon: "trash-can",
            label: t("aiIntelligence.cost.actions.delete"),
            variant: "danger",
            disabled: !props.canWrite,
          },
        ],
        onAction: (key: string) => {
          if (key === "edit") emit("edit", row);
          else if (key === "delete") emit("remove", row.id);
        },
      }),
  },
]);
</script>

<template>
  <TfoDataTable
    :title="t('aiIntelligence.cost.budgets.title')"
    icon="carbon:chart-bar"
    :columns="columns"
    :data="budgets"
    :loading="loading"
    :row-key="(r) => r.id"
    show-count
    :count-label="t('aiIntelligence.cost.budgets.countLabel')"
    exportable
    export-filename="ai-cost-budgets"
    empty-icon="chart-bar"
    :empty-title="t('aiIntelligence.cost.budgets.noBudgetsDefined')"
    :empty-description="t('aiIntelligence.cost.budgets.empty.description')"
  >
    <template #actions>
      <TfoButton v-if="canWrite" variant="primary" size="sm" @click="emit('create')">
        {{ t('aiIntelligence.cost.budgets.addBudget') }}
      </TfoButton>
    </template>
  </TfoDataTable>

  <TfoModal
    :show="showModal"
    preset="card"
    :title="editingId ? t('aiIntelligence.cost.budgets.modal.editTitle') : t('aiIntelligence.cost.budgets.modal.createTitle')"
    :style="{ maxWidth: '860px', width: '95vw' }"
    @update:show="emit('update:show-modal', $event)"
  >
    <TfoForm :model="formModel" label-placement="top">
      <TfoVerticalTabs
        v-model="activeFormTab"
        :tabs="formTabs"
        :descriptions="formTabDescriptions"
        boxed
      >
        <template #general>
          <TfoFormItem :label="t('aiIntelligence.cost.fields.name')" path="name">
            <TfoTextInput v-model:value="formModel.name" :placeholder="t('aiIntelligence.cost.budgets.placeholder.name')" />
          </TfoFormItem>
          <TfoFormItem :label="t('aiIntelligence.cost.budgets.fields.period')" path="period">
            <TfoSelect v-model:value="formModel.period" :options="PERIOD_OPTIONS" />
          </TfoFormItem>
        </template>

        <template #budget>
          <TfoFormItem :label="t('aiIntelligence.cost.budgets.fields.amountUsd')" path="amount">
            <TfoInputNumber v-model:value="formModel.amount" :min="1" style="width: 100%" />
          </TfoFormItem>
        </template>
      </TfoVerticalTabs>
    </TfoForm>
    <template #action>
      <NSpace justify="end">
        <TfoButton variant="secondary" @click="emit('update:show-modal', false)">
          {{ t('common.cancel') }}
        </TfoButton>
        <TfoButton variant="primary" @click="emit('save')">{{ t('aiIntelligence.cost.actions.save') }}</TfoButton>
      </NSpace>
    </template>
  </TfoModal>
</template>
