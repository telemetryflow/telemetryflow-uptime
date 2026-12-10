<script setup lang="ts">
import { ref, computed, h, onMounted } from "vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import { timeCell, TfoPageHeader } from "@/platform";
import type { DataTableColumn } from "naive-ui";
import {
  NButton,
  NTag,
  NSwitch,
  useMessage,
  useDialog,
} from "naive-ui";
import { useI18n } from "vue-i18n";
import { usePredictiveMaintenanceStore } from "@/store/ai-intelligence";
import { usePermission } from "@/composables/usePermission";
import { usePagination } from "@/composables/usePagination";
import type { PredictionModel } from "@/types/ai-intelligence";
import PredictionModelFormModal from "./components/PredictionModelFormModal.vue";

const { t } = useI18n();
const store = usePredictiveMaintenanceStore();
const message = useMessage();
const dialog = useDialog();
const { can } = usePermission();
const { paginationConfig } = usePagination(20);

const canWrite = computed(() => can("ai-intelligence:write"));
const canDelete = computed(() => can("ai-intelligence:delete"));
const showForm = ref(false);
const editingModel = ref<PredictionModel | null>(null);

const statCards = computed(() => {
  const list = store.models;
  return [
    {
      label: t("aiIntelligence.predictive.models.stats.totalModels"),
      value: list.length,
      icon: "carbon:model",
      valueColor: "#3b82f6",
    },
    {
      label: t("aiIntelligence.predictive.models.stats.enabled"),
      value: list.filter((m) => m.isEnabled).length,
      icon: "carbon:checkmark-outline",
      valueColor: "#22c55e",
    },
    {
      label: t("aiIntelligence.predictive.models.stats.running"),
      value: list.filter((m) => m.state === "active").length,
      icon: "carbon:play",
      valueColor: "#06b6d4",
    },
    {
      label: t("aiIntelligence.predictive.models.stats.completed"),
      value: list.filter((m) => m.state === "error").length,
      icon: "carbon:task-complete",
      valueColor: "#8b5cf6",
    },
  ];
});

onMounted(() => store.fetchModels());

function stateType(
  state: string,
): "default" | "success" | "warning" | "error" | "info" {
  const map: Record<string, "default" | "success" | "warning" | "error" | "info"> = {
    idle: "default",
    running: "info",
    completed: "success",
    failed: "error",
  };
  return map[state] ?? "default";
}

async function onToggle(row: PredictionModel, val: boolean) {
  try {
    await store.toggleModel(row.id, val);
    message.success(
      val
        ? t("aiIntelligence.predictive.messages.modelEnabled")
        : t("aiIntelligence.predictive.messages.modelDisabled"),
    );
  } catch (err: any) {
    message.error(err?.message ?? t("aiIntelligence.predictive.messages.toggleFailed"));
  }
}

async function onRun(row: PredictionModel) {
  try {
    await store.runModel(row.id);
    message.success(t("aiIntelligence.predictive.messages.modelRunTriggered"));
    await store.fetchModels();
  } catch (err: any) {
    message.error(err?.message ?? t("aiIntelligence.predictive.messages.runFailed"));
  }
}

async function onDelete(row: PredictionModel) {
  try {
    await store.deleteModel(row.id);
    message.success(t("aiIntelligence.predictive.messages.modelDeleted"));
  } catch (err: any) {
    message.error(err?.message ?? t("aiIntelligence.predictive.messages.deleteFailed"));
  }
}

function openCreate() {
  editingModel.value = null;
  showForm.value = true;
}

function openEdit(row: PredictionModel) {
  store.selectModel(row);
  editingModel.value = row;
  showForm.value = true;
}

async function handleSaved() {
  showForm.value = false;
  await store.fetchModels();
}

const columns = computed<DataTableColumn<PredictionModel>[]>(() => [
  {
    title: t("aiIntelligence.predictive.models.columns.name"),
    subtitle: t("aiIntelligence.predictive.models.columns.nameSub"),
    key: "name",
    ellipsis: { tooltip: true },
    render: (row) =>
      h(
        "span",
        {
          style: "cursor:pointer;font-weight:500",
          onClick: () => openEdit(row),
        },
        row.name,
      ),
  },
  {
    title: t("aiIntelligence.predictive.models.columns.resource"),
    subtitle: t("aiIntelligence.predictive.models.columns.resourceSub"),
    key: "resourceType",
    width: 100,
    render: (row) =>
      h(NTag, { size: "small", type: "info" }, { default: () => row.resourceType }),
  },
  {
    title: t("aiIntelligence.predictive.models.columns.algorithm"),
    subtitle: t("aiIntelligence.predictive.models.columns.algorithmSub"),
    key: "algorithm",
    width: 150,
    render: (row) =>
      h(NTag, { size: "small" }, { default: () => row.algorithm }),
  },
  {
    title: t("aiIntelligence.predictive.models.columns.threshold"),
    subtitle: t("aiIntelligence.predictive.models.columns.thresholdSub"),
    key: "alertThreshold",
    width: 100,
    render: (row) =>
      h(
        "span",
        { style: "font-size:12px" },
        `${Math.round((row.alertThreshold ?? 0.7) * 100)}%`,
      ),
  },
  {
    title: t("aiIntelligence.predictive.models.columns.state"),
    subtitle: t("aiIntelligence.predictive.models.columns.stateSub"),
    key: "state",
    width: 100,
    render: (row) =>
      h(
        NTag,
        { type: stateType(row.state), size: "small" },
        { default: () => row.state },
      ),
  },
  {
    title: t("aiIntelligence.predictive.models.columns.enabled"),
    subtitle: t("aiIntelligence.predictive.models.columns.enabledSub"),
    key: "isEnabled",
    width: 80,
    render: (row) =>
      h(NSwitch, {
        value: row.isEnabled,
        disabled: !canWrite.value,
        size: "small",
        onUpdateValue: (val: boolean) => onToggle(row, val),
      }),
  },
  {
    title: t("aiIntelligence.predictive.models.columns.lastRun"),
    subtitle: t("aiIntelligence.predictive.models.columns.lastRunSub"),
    key: "lastEvaluatedAt",
    width: 155,
    render: (row) =>
      row.lastEvaluatedAt
        ? timeCell(row.lastEvaluatedAt)
        : h(
            "span",
            { style: "font-size:12px;opacity:0.7" },
            t("aiIntelligence.predictive.models.never"),
          ),
  },
  {
    title: t("aiIntelligence.predictive.models.columns.action"),
    subtitle: t("aiIntelligence.predictive.models.columns.actionSub"),
    key: "actions",
    width: 120,
    align: "center" as const,
    fixed: "right" as const,
    render: (row) => {
      const actions = [
        {
          key: "run",
          icon: "carbon:play",
          label: t("aiIntelligence.predictive.models.actions.run"),
          disabled: !canWrite.value,
        },
        {
          key: "edit",
          icon: "carbon:edit",
          label: t("aiIntelligence.predictive.models.actions.edit"),
          disabled: !canWrite.value,
        },
        {
          key: "delete",
          icon: "carbon:trash-can",
          label: t("aiIntelligence.predictive.models.actions.delete"),
          variant: "danger" as const,
          disabled: !canDelete.value,
        },
      ];

      return h(TfoTableActions, {
        actions,
        onAction: (key: string) => {
          switch (key) {
            case "run":
              onRun(row);
              break;
            case "edit":
              openEdit(row);
              break;
            case "delete":
              dialog.warning({
                title: t("aiIntelligence.predictive.models.deleteDialog.title"),
                content: t("aiIntelligence.predictive.models.deleteDialog.content"),
                positiveText: t("aiIntelligence.predictive.models.actions.delete"),
                negativeText: t("common.cancel"),
                onPositiveClick: () => onDelete(row),
              });
              break;
          }
        },
      });
    },
  },
]);
</script>

<template>
  <div class="prediction-models-view">
    <TfoPageHeader
      :title="t('aiIntelligence.predictive.models.pageTitle')"
      :subtitle="t('aiIntelligence.predictive.models.pageSubtitle')"
      icon="carbon:machine-learning-model"
    />

    <div class="grid grid--stats">
      <TfoStatCard v-for="(card, i) in statCards" :key="i" v-bind="card" />
    </div>

    <TfoDataTable
      :title="t('aiIntelligence.predictive.models.title')"
      icon="carbon:model"
      :columns="columns"
      :data="store.models"
      :loading="store.modelsLoading"
      :scroll-x="1000"
      size="small"
      show-count
      :count-label="t('aiIntelligence.shared.records')"
      exportable
      export-filename="ai-predictive-models"
    >
      <template #actions>
        <NButton
          v-if="canWrite"
          type="primary"
          size="small"
          @click="openCreate"
        >
          <template #icon>
            <TfoIcon icon="carbon:add" />
          </template>
          {{ t('aiIntelligence.predictive.models.actions.add') }}
        </NButton>
      </template>
    </TfoDataTable>

    <PredictionModelFormModal
      v-if="showForm"
      :model="editingModel"
      @saved="handleSaved"
      @cancel="showForm = false"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/ai-intelligence/predictive-maintenance/models.scss"></style>
