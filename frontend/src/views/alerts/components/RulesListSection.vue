<script setup lang="ts">
// RulesListSection — alert rules table with inline enable toggle + Action menu.
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NSwitch } from "naive-ui";
import type { DataTableColumn } from "naive-ui";
import { Icon } from "@iconify/vue";
import {
  TfoDataTable,
  TfoBadge,
  createActionColumn,
} from "@/platform";
import { getChannelIcon } from "@/utils";
import { useAlertsStore } from "@/store";
import type { AlertRule, AlertSeverity } from "@/types";

defineProps<{ rules: AlertRule[] }>();

const emit = defineEmits<{
  edit: [rule: AlertRule];
  duplicate: [id: string];
  remove: [id: string];
  toggle: [id: string];
  create: [];
}>();

const store = useAlertsStore();
const { t } = useI18n();

const OP_SYMBOL: Record<AlertCondition["operator"], string> = {
  gt: ">",
  gte: ">=",
  lt: "<",
  lte: "<=",
  eq: "==",
  neq: "!=",
} as Record<string, string>;
type AlertCondition = AlertRule["condition"];

const severityBadge: Record<AlertSeverity, "error" | "warning" | "info"> = {
  critical: "error",
  warning: "warning",
  info: "info",
};

function ruleChannels(rule: AlertRule) {
  if (rule.useDefaultChannels !== false || !rule.channelIds) return [];
  return rule.channelIds
    .map((id) => store.notificationChannels.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));
}

const columns = computed<DataTableColumn<AlertRule>[]>(() => [
  {
    title: t("alerts.rulesTable.name"),
    subtitle: t("alerts.rulesTable.nameSub"),
    key: "name",
    minWidth: 260,
    render: (row) =>
      h("div", { style: { display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 } }, [
        h("span", { style: { fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, row.name),
        h("span", { style: { fontSize: "12px", opacity: 0.6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, row.description || row.query),
      ]),
  },
  {
    title: t("alerts.rulesTable.condition"),
    subtitle: t("alerts.rulesTable.conditionSub"),
    key: "condition",
    width: 150,
    render: (row) =>
      h("span", { style: { fontFamily: "var(--font-mono, monospace)", fontSize: "13px" } }, `${OP_SYMBOL[row.condition.operator]} ${row.condition.threshold}`),
  },
  {
    title: t("alerts.rulesTable.duration"),
    subtitle: t("alerts.rulesTable.for"),
    key: "duration",
    width: 100,
    render: (row) => h("span", { style: { fontSize: "13px" } }, row.duration),
  },
  {
    title: t("alerts.rulesTable.severity"),
    subtitle: t("alerts.rulesTable.tier"),
    key: "severity",
    width: 120,
    render: (row) => h(TfoBadge, { variant: severityBadge[row.severity] }, { default: () => row.severity }),
  },
  {
    title: t("alerts.rulesTable.channels"),
    subtitle: t("alerts.rulesTable.notify"),
    key: "channels",
    width: 140,
    render: (row) => {
      const chs = ruleChannels(row);
      if (!chs.length) return h("span", { style: { fontSize: "12px", opacity: 0.6 } }, t("alerts.rulesTable.defaults"));
      return h(
        "div",
        { style: { display: "flex", gap: "6px", alignItems: "center" } },
        [
          h(Icon, { icon: getChannelIcon(chs[0].type), width: 16, height: 16 }),
          h("span", { style: { fontSize: "12px" } }, chs.length > 1 ? `${chs[0].name} +${chs.length - 1}` : chs[0].name),
        ],
      );
    },
  },
  {
    title: t("alerts.rulesTable.enabled"),
    subtitle: t("alerts.rulesTable.state"),
    key: "enabled",
    width: 100,
    align: "center",
    render: (row) =>
      h(NSwitch, {
        value: row.enabled,
        size: "small",
        "onUpdate:value": () => emit("toggle", row.id),
      }),
  },
  createActionColumn<AlertRule>(
    [
      { key: "edit", label: t("alerts.rulesTable.actions.edit"), icon: "carbon:edit" },
      { key: "duplicate", label: t("alerts.rulesTable.actions.duplicate"), icon: "carbon:copy" },
      {
        key: "remove",
        label: t("alerts.rulesTable.actions.delete"),
        icon: "carbon:trash-can",
        danger: true,
      },
    ],
    (key, row) => {
      if (key === "edit") emit("edit", row);
      else if (key === "duplicate") emit("duplicate", row.id);
      else if (key === "remove") emit("remove", row.id);
    },
    { title: t("alerts.list.table.action"), mode: "menu" },
  ),
]);
</script>

<template>
  <TfoDataTable
    :title="t('alerts.rules.title')"
    icon="rule"
    :columns="columns"
    :data="rules"
    :row-key="(row) => row.id"
    show-count
    :count-label="t('alerts.rulesTable.countLabel')"
    exportable
    export-filename="alert-rules"
    scroll-x="1600"
    empty-icon="rule"
    :empty-title="t('alerts.rulesTable.emptyTitle')"
    :empty-description="t('alerts.rulesTable.emptyDescription')"
  />
</template>
