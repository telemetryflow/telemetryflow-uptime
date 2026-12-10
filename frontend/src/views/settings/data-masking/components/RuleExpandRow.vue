<template>
  <!-- TfoDataTable standard header (title + subtitle + count badge + search
       + export CSV/JSON) replaces the old hand-rolled .section wrapper and
       the legacy common/DataTable. -->
  <div class="rule-expand">
    <TfoDataTable
      :columns="columns"
      :data="rules"
      :row-key="(row: MaskingRule) => String(row.id ?? row.name)"
      :title="t('settings.dataMasking.ruleTable.title')"
      :subtitle="t('settings.dataMasking.ruleTable.subtitle')"
      icon="carbon:list-checked"
      size="small"
      :page-size="5"
      show-count
      :count-label="t('settings.dataMasking.ruleTable.title')"
      searchable
      :search-placeholder="t('common.searchPlaceholder')"
      exportable
      export-filename="data-masking-rules"
      empty-icon="carbon:list-checked"
      :empty-title="t('settings.dataMasking.ruleTable.emptyTitle')"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import { MatchType } from "@/types/data-masking";
import type { MaskingRule } from "@/types/data-masking";

const props = defineProps<{ rules: MaskingRule[] }>();

const { t } = useI18n();

const targetLabel = (v: string): string => {
  const key: Record<string, string> = {
    all: "all",
    body: "body",
    resource_attributes: "resourceAttrs",
    log_attributes: "logAttrs",
    span_attributes: "spanAttrs",
    metadata: "metadata",
  };
  return key[v] ? t(`settings.dataMasking.ruleTable.target.${key[v]}`) : v;
};

const MASK_ICONS: Record<string, string> = {
  REDACT: "carbon:edit-off",
  HASH: "carbon:password",
  REPLACE: "carbon:renew",
  TRUNCATE: "carbon:cut",
};

const MASK_TYPES: Record<string, "default" | "error" | "warning" | "info" | "success"> = {
  REDACT: "error",
  HASH: "info",
  REPLACE: "warning",
  TRUNCATE: "default",
};

const columns = computed<DataTableColumns<MaskingRule>>(() => [
  {
    key: "priority",
    title: t("settings.dataMasking.ruleTable.col.priority"),
    width: 52,
    align: "center",
    render: (row, i) =>
      h("span", { class: "priority-badge" }, String(row.priority ?? i + 1)),
  },
  {
    key: "name",
    title: t("settings.dataMasking.ruleTable.col.name"),
    minWidth: 200,
    ellipsis: false,
    render: (row) =>
      h("div", { style: { display: "flex", flexDirection: "column", gap: "2px", whiteSpace: "normal", wordBreak: "break-word" } }, [
        h("span", { style: { fontSize: "14px", fontWeight: 600 } }, row.name),
        row.description ? h("span", { style: { fontSize: "11px", fontWeight: 400, opacity: 0.55 } }, row.description) : null,
      ]),
  },
  {
    key: "targetField",
    title: t("settings.dataMasking.ruleTable.col.target"),
    width: 120,
    align: "center",
    render: (row) =>
      h(NTag, { bordered: false, size: "small" }, {
        default: () => h("span", { style: { fontWeight: 600 } }, targetLabel(row.targetField)),
      }),
  },
  {
    key: "matchType",
    title: t("settings.dataMasking.ruleTable.col.match"),
    width: 90,
    align: "center",
    render: (row) =>
      h(NTag, { bordered: false, size: "small", type: "info" }, {
        default: () => h("span", { style: { fontWeight: 600 } }, row.matchType.toUpperCase()),
      }),
  },
  {
    key: "pattern",
    title: t("settings.dataMasking.ruleTable.col.pattern"),
    minWidth: 180,
    ellipsis: false,
    render: (row) =>
      h("code", { class: "pattern-code" },
        row.matchType === MatchType.BUILTIN
          ? (row.builtinPattern ?? "—")
          : (row.customPattern ?? "—"),
      ),
  },
  {
    key: "maskType",
    title: t("settings.dataMasking.ruleTable.col.maskType"),
    width: 120,
    align: "center",
    render: (row) =>
      h(NTag, {
        bordered: false,
        size: "small",
        type: MASK_TYPES[row.maskType] ?? "default",
      }, {
        default: () => h("span", { style: { fontWeight: 600 } }, row.maskType),
        icon: () => h(TfoIcon, { icon: MASK_ICONS[row.maskType] ?? "carbon:filter" }),
      }),
  },
  {
    key: "enabled",
    title: t("settings.dataMasking.ruleTable.col.status"),
    width: 100,
    align: "center",
    render: (row) =>
      h(NTag, {
        bordered: false,
        size: "small",
        type: row.enabled ? "success" : "default",
      }, { default: () => h("span", { style: { fontWeight: 600 } }, row.enabled ? t("settings.dataMasking.ruleTable.status.on") : t("settings.dataMasking.ruleTable.status.off")) }),
  },
]);
</script>

<style scoped lang="scss" src="@/styles/sfc/views/settings/data-masking/components/RuleExpandRow.scss"></style>
