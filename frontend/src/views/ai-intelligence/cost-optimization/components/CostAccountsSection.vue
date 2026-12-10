<script setup lang="ts">
// CostAccountsSection — cloud-accounts datatable + create/edit modal.
import { computed, h, ref } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoDataTable,
  TfoBadge,
  TfoTableActions,
  TfoVolumeBars,
  TfoButton,
  TfoModal,
  TfoForm,
  TfoFormItem,
  TfoTextInput,
  TfoSelect,
  TfoSwitch,
  TfoVerticalTabs,
  timeCell,
} from "@/platform";
import { NSpace, type DataTableColumn } from "naive-ui";
import { useAppStore } from "@/store/app";
import { usd } from "../useCloudCostData";
import { PROVIDER_OPTIONS } from "../useCostAccountsData";
import type { CloudAccount } from "@/types/ai-intelligence";

const props = defineProps<{
  accounts: CloudAccount[];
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
  edit: [account: CloudAccount];
  save: [];
  remove: [id: string];
  test: [id: string];
  sync: [id: string];
}>();

const { t } = useI18n();
const appStore = useAppStore();

// Vertical-tab form groups (TFO form standard).
type AccountFormTab = "general" | "connection";
const activeFormTab = ref<AccountFormTab>("general");
const formTabs = computed<{ key: AccountFormTab; label: string; icon: string }[]>(() => [
  { key: "general", label: t("aiIntelligence.cost.accounts.form.tabs.general"), icon: "carbon:settings" },
  { key: "connection", label: t("aiIntelligence.cost.accounts.form.tabs.connection"), icon: "carbon:plug" },
]);
const formTabDescriptions = computed<Record<AccountFormTab, string>>(() => ({
  general: t("aiIntelligence.cost.accounts.form.desc.general"),
  connection: t("aiIntelligence.cost.accounts.form.desc.connection"),
}));

// Per-bar epoch-ms timestamps for the mini bar chart, interpolated across the
// active global time range (the trend arrays are plain counts) — lets
// TfoVolumeBars show the standard time-header tooltip (matches Logs Patterns).
function trendTimestamps(n: number): number[] {
  const { start, end } = appStore.globalTimeRange;
  return n > 1
    ? Array.from({ length: n }, (_, i) => start + ((end - start) * i) / (n - 1))
    : [start];
}

const STATUS_VARIANT: Record<string, "success" | "warning" | "error" | "default"> = {
  active: "success",
  pending: "warning",
  error: "error",
  disabled: "default",
};

const TREND_COLOR: Record<string, string> = {
  up: "#f97316",
  down: "#10b981",
  flat: "#94a3b8",
};

const columns = computed<DataTableColumn<CloudAccount>[]>(() => [
  {
    title: t("aiIntelligence.cost.accounts.columns.account"),
    subtitle: t("aiIntelligence.cost.accounts.columns.accountSub"),
    key: "name",
    render: (row) =>
      h("div", [
        h("div", { class: "font-medium" }, row.name),
        h("div", { class: "text-xs text-gray-500" }, row.accountIdentifier ?? "—"),
      ]),
  },
  {
    title: t("aiIntelligence.cost.accounts.columns.provider"),
    subtitle: t("aiIntelligence.cost.accounts.columns.providerSub"),
    key: "provider",
    render: (row) =>
      h(TfoBadge, { variant: "info" }, { default: () => row.provider.toUpperCase() }),
  },
  {
    title: t("aiIntelligence.cost.accounts.columns.mtdSpend"),
    subtitle: t("aiIntelligence.cost.accounts.columns.mtdSpendSub"),
    key: "mtdSpend",
    align: "right",
    render: (row) =>
      h("span", { class: "font-semibold" }, usd(row.mtdSpend ?? 0)),
  },
  {
    title: t("aiIntelligence.cost.accounts.columns.trend"),
    subtitle: t("aiIntelligence.cost.accounts.columns.trendSub"),
    key: "spendTrend",
    unsortable: true,
    render: (row) =>
      row.spendTrend && row.spendTrend.length
        ? h(
            "div",
            { style: "width: 96px" },
            [
              h(TfoVolumeBars, {
                data: row.spendTrend,
                color: TREND_COLOR[row.trendDirection ?? "flat"],
                richTooltip: true,
                unitLabel: "USD",
                valueLabel: row.name,
                timestamps: trendTimestamps(row.spendTrend.length),
                height: 32,
              }),
            ],
          )
        : h("span", { class: "text-gray-400" }, "—"),
  },
  {
    title: t("aiIntelligence.cost.accounts.columns.status"),
    subtitle: t("aiIntelligence.cost.accounts.columns.statusSub"),
    key: "status",
    render: (row) =>
      h(
        TfoBadge,
        { variant: STATUS_VARIANT[row.status] ?? "default" },
        { default: () => row.status },
      ),
  },
  {
    title: t("aiIntelligence.cost.accounts.columns.lastSync"),
    subtitle: t("aiIntelligence.cost.accounts.columns.lastSyncSub"),
    key: "lastSyncAt",
    render: (row) => timeCell(row.lastSyncAt),
  },
  {
    title: t("aiIntelligence.cost.columns.action"),
    key: "actions",
    align: "center",
    unsortable: true,
    render: (row) =>
      h(TfoTableActions, {
        actions: [
          { key: "test", icon: "connection-signal", label: t("aiIntelligence.cost.accounts.actions.testConnection") },
          { key: "sync", icon: "renew", label: t("aiIntelligence.cost.accounts.actions.syncNow") },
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
          if (key === "test") emit("test", row.id);
          else if (key === "sync") emit("sync", row.id);
          else if (key === "edit") emit("edit", row);
          else if (key === "delete") emit("remove", row.id);
        },
      }),
  },
]);
</script>

<template>
  <TfoDataTable
    :title="t('aiIntelligence.cost.accounts.title')"
    icon="carbon:cloud"
    :columns="columns"
    :data="accounts"
    :loading="loading"
    :row-key="(r) => r.id"
    :scroll-x="1180"
    show-count
    :count-label="t('aiIntelligence.cost.accounts.countLabel')"
    searchable
    :search-placeholder="t('aiIntelligence.cost.accounts.searchPlaceholder')"
    :search-columns="['name', 'accountIdentifier', 'provider', 'status']"
    exportable
    export-filename="ai-cost-accounts"
    empty-icon="cloud"
    :empty-title="t('aiIntelligence.cost.accounts.empty.title')"
    :empty-description="t('aiIntelligence.cost.accounts.empty.description')"
  >
    <template #actions>
      <TfoButton v-if="canWrite" variant="primary" size="sm" @click="emit('create')">
        {{ t('aiIntelligence.cost.accounts.addAccount') }}
      </TfoButton>
    </template>
  </TfoDataTable>

  <TfoModal
    :show="showModal"
    preset="card"
    :title="editingId ? t('aiIntelligence.cost.accounts.modal.editTitle') : t('aiIntelligence.cost.accounts.modal.createTitle')"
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
            <TfoTextInput v-model:value="formModel.name" :placeholder="t('aiIntelligence.cost.accounts.placeholder.name')" />
          </TfoFormItem>
          <TfoFormItem :label="t('aiIntelligence.cost.accounts.fields.provider')" path="provider">
            <TfoSelect
              v-model:value="formModel.provider"
              :options="PROVIDER_OPTIONS"
              :disabled="!!editingId"
            />
          </TfoFormItem>
          <TfoFormItem :label="t('aiIntelligence.cost.accounts.fields.enabled')" path="isEnabled">
            <TfoSwitch v-model:value="formModel.isEnabled" />
          </TfoFormItem>
        </template>

        <template #connection>
          <TfoFormItem :label="t('aiIntelligence.cost.accounts.fields.accountIdentifier')" path="accountIdentifier">
            <TfoTextInput
              v-model:value="formModel.accountIdentifier"
              :placeholder="t('aiIntelligence.cost.accounts.placeholder.accountIdentifier')"
            />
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
