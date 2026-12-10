<script setup lang="ts">
import { h, computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import type { DataTableColumn } from "naive-ui";
import { NTag, NSwitch, NButton, NButtonGroup, NTooltip } from "naive-ui";
import { TfoTextInput } from "@/platform";
import type { DetectionRule } from "@/types/ai-intelligence";
import { bs, signalColors, stateColors, baselineColors } from "./anomalyBadges";

const props = defineProps<{
  rules: DetectionRule[];
  loading: boolean;
  canWrite: boolean;
  canDelete: boolean;
  pageSize: number;
}>();

const searchQuery = defineModel<string>("search", { default: "" });

const emit = defineEmits<{
  refresh: [];
  "export-csv": [];
  "export-json": [];
  create: [];
  edit: [rule: DetectionRule];
  recompute: [rule: DetectionRule];
  delete: [rule: DetectionRule];
  toggle: [rule: DetectionRule, enabled: boolean];
}>();

const { t } = useI18n();

const ruleColumns = computed<DataTableColumn<DetectionRule>[]>(() => [
  {
    title: t("aiIntelligence.anomaly.rulesTable.columns.name"),
    subtitle: t("aiIntelligence.anomaly.rulesTable.columns.nameSub"),
    key: "name",
    minWidth: 220,
    sorter: (a, b) => a.name.localeCompare(b.name),
    defaultSortOrder: "ascend",
    render: (row) =>
      h(
        "div",
        { style: { display: "flex", flexDirection: "column", gap: "2px" } },
        [
          h("span", { style: { fontWeight: 600, fontSize: "14px" } }, row.name),
          h(
            "span",
            {
              style: {
                fontFamily: "JetBrains Mono,monospace",
                fontSize: "11px",
                color: "var(--n-text-color-3)",
              },
            },
            row.metricName,
          ),
        ],
      ),
  },
  {
    title: t("aiIntelligence.anomaly.rulesTable.columns.signal"),
    subtitle: t("aiIntelligence.anomaly.rulesTable.columns.signalSub"),
    key: "signalType",
    width: 120,
    render: (row) => {
      const c = signalColors[row.signalType] ?? "#6b7280";
      return h(
        "span",
        {
          style: bs(`${c}22`, c, {
            border: `1px solid ${c}44`,
            textTransform: "none",
            fontWeight: "500",
          }),
        },
        row.signalType,
      );
    },
  },
  {
    title: t("aiIntelligence.anomaly.rulesTable.columns.method"),
    subtitle: t("aiIntelligence.anomaly.rulesTable.columns.methodSub"),
    key: "detectionMethod",
    width: 120,
    render: (row) =>
      h(
        NTag,
        { size: "small", bordered: false },
        { default: () => row.detectionMethod },
      ),
  },
  {
    title: t("aiIntelligence.anomaly.rulesTable.columns.state"),
    subtitle: t("aiIntelligence.anomaly.rulesTable.columns.stateSub"),
    key: "state",
    width: 130,
    render: (row) => {
      const cfg = stateColors[row.state] ?? { bg: "#6b7280", color: "#fff" };
      return h("span", { style: bs(cfg.bg, cfg.color) }, row.state);
    },
  },
  {
    title: t("aiIntelligence.anomaly.rulesTable.columns.baseline"),
    subtitle: t("aiIntelligence.anomaly.rulesTable.columns.baselineSub"),
    key: "baselineStatus",
    width: 120,
    render: (row) => {
      const cfg = baselineColors[row.baselineStatus] ?? baselineColors.pending;
      return h(
        "span",
        {
          style: {
            ...bs(cfg.bg, cfg.color),
            border: `1px solid ${cfg.color}44`,
          },
        },
        row.baselineStatus,
      );
    },
  },
  {
    title: t("aiIntelligence.anomaly.rulesTable.columns.enabled"),
    subtitle: t("aiIntelligence.anomaly.rulesTable.columns.enabledSub"),
    key: "enabled",
    width: 120,
    render: (row) =>
      h(NSwitch, {
        value: row.enabled,
        size: "small",
        disabled: !props.canWrite,
        "onUpdate:value": (v: boolean) =>
          props.canWrite && emit("toggle", row, v),
      }),
  },
  {
    title: t("aiIntelligence.anomaly.rulesTable.columns.lastScore"),
    subtitle: t("aiIntelligence.anomaly.rulesTable.columns.lastScoreSub"),
    key: "lastAnomalyScore",
    width: 110,
    sorter: (a, b) => (a.lastAnomalyScore ?? 0) - (b.lastAnomalyScore ?? 0),
    render: (row) =>
      row.lastAnomalyScore != null
        ? h(
            "span",
            {
              style: {
                fontWeight: 700,
                color:
                  row.lastAnomalyScore >= 0.8
                    ? "#ef4444"
                    : row.lastAnomalyScore >= 0.6
                      ? "#f59e0b"
                      : "#06b6d4",
              },
            },
            row.lastAnomalyScore.toFixed(3),
          )
        : h("span", { style: { color: "var(--n-text-color-3)" } }, "—"),
  },
  {
    title: t("aiIntelligence.anomaly.rulesTable.columns.action"),
    subtitle: t("aiIntelligence.anomaly.rulesTable.columns.actionSub"),
    key: "actions",
    width: 80,
    fixed: "right" as const,
    align: "center",
    render: (row) =>
      h(TfoTableActions, {
        actions: [
          {
            key: "edit",
            icon: "carbon:edit",
            label: t("aiIntelligence.anomaly.rulesTable.actions.edit"),
            disabled: !props.canWrite,
          },
          {
            key: "recompute",
            icon: "carbon:reset",
            label: t("aiIntelligence.anomaly.rulesTable.actions.recompute"),
            disabled: !props.canWrite,
          },
          {
            key: "delete",
            icon: "carbon:trash-can",
            label: t("aiIntelligence.anomaly.rulesTable.actions.delete"),
            variant: "danger",
            disabled: !props.canDelete,
          },
        ],
        onAction: (key: string) => {
          if (key === "edit" && props.canWrite) emit("edit", row);
          if (key === "recompute" && props.canWrite) emit("recompute", row);
          if (key === "delete" && props.canDelete) emit("delete", row);
        },
      }),
  },
]);
</script>

<template>
  <div>
    <div class="table-actions">
      <TfoTextInput
        v-model:value="searchQuery"
        :placeholder="t('aiIntelligence.anomaly.rulesTable.searchPlaceholder')"
        size="small"
        clearable
        class="search-input"
      >
        <template #prefix>
          <TfoIcon icon="carbon:search" />
        </template>
      </TfoTextInput>
      <n-button-group size="small">
        <n-button @click="emit('refresh')">
          <template #icon>
            <TfoIcon icon="carbon:renew" />
          </template>{{ t('common.refresh') }}
        </n-button>
        <n-button @click="emit('export-csv')">
          <template #icon>
            <TfoIcon icon="carbon:download" />
          </template>{{ t('aiIntelligence.anomaly.rulesTable.exportCsv') }}
        </n-button>
        <n-button @click="emit('export-json')">
          <template #icon>
            <TfoIcon icon="carbon:json-reference" />
          </template>{{ t('aiIntelligence.anomaly.rulesTable.exportJson') }}
        </n-button>
      </n-button-group>
      <n-tooltip
        v-if="!canWrite"
        trigger="hover"
      >
        <template #trigger>
          <n-button
            type="primary"
            size="small"
            disabled
          >
            <template #icon>
              <TfoIcon icon="carbon:add" />
            </template>{{ t('aiIntelligence.anomaly.rulesTable.newRule') }}
          </n-button>
        </template>
        {{ t('aiIntelligence.common.insufficientPermissions') }}
      </n-tooltip>
      <n-button
        v-else
        type="primary"
        size="small"
        @click="emit('create')"
      >
        <template #icon>
          <TfoIcon icon="carbon:add" />
        </template>{{ t('aiIntelligence.anomaly.rulesTable.newRule') }}
      </n-button>
    </div>
    <div class="section-content">
      <TfoDataTable
        :columns="ruleColumns"
        :data="rules"
        :row-key="(row: DetectionRule) => row.id"
        size="small"
        :scroll-x="1020"
        :loading="loading"
        :page-size="pageSize"
        show-count
        :count-label="t('aiIntelligence.shared.records')"
        exportable
        export-filename="ai-anomaly-rules"
      />
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/ai-intelligence/anomaly-detection/components/AnomalyRulesTable.scss"></style>
