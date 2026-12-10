<script setup lang="ts">
// RuleTemplatesListSection — table of pre-configured alert rule templates with
// "Use Template" + "View" actions. Standard TfoDataTable house style.
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import type { DataTableColumn } from "naive-ui";
import { TfoDataTable, TfoBadge, createActionColumn } from "@/platform";
import {
  getCategoryDisplay,
  type AlertRuleTemplate,
} from "@/utils/telemetry/alerts/rules-library";

const props = defineProps<{ templates: AlertRuleTemplate[] }>();

const emit = defineEmits<{
  use: [tpl: AlertRuleTemplate];
  view: [tpl: AlertRuleTemplate];
}>();

const { t } = useI18n();

const severityBadge: Record<AlertRuleTemplate["severity"], "error" | "warning" | "info"> = {
  critical: "error",
  warning: "warning",
  info: "info",
};

const columns = computed<DataTableColumn<AlertRuleTemplate>[]>(() => [
  {
    title: t("alerts.ruleTemplates.table.name"),
    subtitle: t("alerts.ruleTemplates.table.nameSub"),
    key: "name",
    minWidth: 280,
    render: (row) =>
      h("div", { style: { display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 } }, [
        h("span", { style: { fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, row.name),
        h("span", { style: { fontSize: "12px", opacity: 0.6, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, row.description),
      ]),
  },
  {
    title: t("alerts.ruleTemplates.table.category"),
    subtitle: t("alerts.ruleTemplates.table.categorySub"),
    key: "category",
    width: 180,
    render: (row) => h("span", { style: { fontSize: "13px" } }, (getCategoryDisplay(row.category)?.label ?? row.category)),
  },
  {
    title: t("alerts.ruleTemplates.table.severity"),
    subtitle: t("alerts.ruleTemplates.table.severitySub"),
    key: "severity",
    width: 120,
    render: (row) => h(TfoBadge, { variant: severityBadge[row.severity] }, { default: () => row.severity }),
  },
  {
    title: t("alerts.ruleTemplates.table.source"),
    subtitle: t("alerts.ruleTemplates.table.sourceSub"),
    key: "source",
    width: 150,
    render: (row) => h("span", { style: { fontSize: "13px", opacity: 0.85 } }, row.source?.name || "—"),
  },
  {
    title: t("alerts.ruleTemplates.table.condition"),
    subtitle: t("alerts.ruleTemplates.table.conditionSub"),
    key: "condition",
    minWidth: 240,
    render: (row) =>
      h(
        "span",
        { style: { fontFamily: "var(--font-mono, monospace)", fontSize: "12px", opacity: 0.8, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", display: "block" } },
        row.promql || row.tfqlQuery || `${row.conditions?.[0]?.metric ?? ""} ${row.conditions?.[0]?.operator ?? ""} ${row.conditions?.[0]?.threshold ?? ""}`,
      ),
  },
  createActionColumn<AlertRuleTemplate>(
    [
      { key: "use", label: t("alerts.ruleTemplates.actions.useTemplate"), icon: "carbon:add" },
      { key: "view", label: t("alerts.ruleTemplates.actions.viewTemplate"), icon: "carbon:magnify" },
    ],
    (key, row) => {
      if (key === "use") emit("use", row);
      else if (key === "view") emit("view", row);
    },
    { title: t("alerts.list.table.action"), mode: "menu" },
  ),
]);

// Sanitized export rows (flatten nested fields for CSV/JSON).
const exportRows = computed(() =>
  props.templates.map((tpl) => ({
    id: tpl.id,
    name: tpl.name,
    description: tpl.description,
    category: getCategoryDisplay(tpl.category)?.label ?? tpl.category,
    severity: tpl.severity,
    source: tpl.source?.name ?? "",
    forDuration: tpl.forDuration,
    promql: tpl.promql ?? "",
  })),
);
</script>

<template>
  <TfoDataTable
    :title="t('alerts.ruleTemplates.title')"
    icon="rule"
    :columns="columns"
    :data="templates"
    :row-key="(row) => row.id"
    show-count
    :count-label="t('alerts.ruleTemplates.countLabel')"
    searchable
    :search-placeholder="t('alerts.ruleTemplates.filter.searchPlaceholder')"
    exportable
    export-filename="alert-rule-templates"
    :export-data="exportRows"
    :scroll-x="1070"
    empty-icon="rule"
    :empty-title="t('alerts.ruleTemplates.emptyTitle')"
    :empty-description="t('alerts.ruleTemplates.emptyDescription')"
  />
</template>
