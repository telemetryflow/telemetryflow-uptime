<script setup lang="ts">
/**
 * CardinalityChangesTable — audit log of tier-change decisions (CRD30004,
 * Wave 4). Read-only view over cardinality_changes: who approved/rejected which
 * tier move, with the cost estimate recorded at decision time. Nothing here is
 * auto-applied.
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { TfoDataTable, timeCell } from "@/platform";
import type { CardinalityChange } from "@/api/cardinality";

const { t } = useI18n();

const props = defineProps<{
  changes: CardinalityChange[];
  loading?: boolean;
}>();

const TIER_TYPE: Record<string, "success" | "info" | "warning" | "default" | "error"> = {
  T1: "success",
  T2: "info",
  T3: "warning",
  T4: "default",
  T5: "error",
};
const DECISION_TYPE: Record<string, "success" | "error" | "warning" | "default" | "info"> = {
  approved: "success",
  rejected: "error",
  proposed: "warning",
  applied: "info",
  rolled_back: "default",
};

function tierTag(tier: string | null) {
  if (!tier) return h("span", "—");
  return h(NTag, { size: "small", bordered: false, type: TIER_TYPE[tier] ?? "default" }, () => tier);
}

const columns = computed(() => [
  {
    title: t("cardinality.table.column"),
    subtitle: t("cardinality.table.columnSub"),
    key: "columnName",
    width: 190,
    ellipsis: { tooltip: true },
    render: (row: CardinalityChange) => h("span", { class: "mono" }, row.columnName),
  },
  {
    title: t("cardinality.table.tableName"),
    subtitle: t("cardinality.table.tableNameSub"),
    key: "tableName",
    width: 190,
    ellipsis: { tooltip: true },
    render: (row: CardinalityChange) => h("span", { class: "mono" }, row.tableName),
  },
  {
    title: t("cardinality.rec.current"),
    subtitle: t("cardinality.rec.currentSub"),
    key: "beforeTier",
    width: 100,
    align: "center" as const,
    render: (row: CardinalityChange) => tierTag(row.beforeTier),
  },
  {
    title: t("cardinality.rec.recommended"),
    subtitle: t("cardinality.rec.recommendedSub"),
    key: "afterTier",
    width: 120,
    align: "center" as const,
    render: (row: CardinalityChange) => tierTag(row.afterTier),
  },
  {
    title: t("cardinality.changes.decision"),
    subtitle: t("cardinality.changes.decisionSub"),
    key: "status",
    width: 130,
    align: "center" as const,
    render: (row: CardinalityChange) =>
      h(NTag, { size: "small", bordered: false, type: DECISION_TYPE[row.status] ?? "default" }, () =>
        t(`cardinality.decision.${row.status}`),
      ),
  },
  {
    title: t("cardinality.changes.storageDelta"),
    subtitle: t("cardinality.changes.storageDeltaSub"),
    key: "cost",
    width: 140,
    render: (row: CardinalityChange) => {
      const c = row.costEstimate;
      if (!c) return h("span", "—");
      const sign = c.storageDeltaPct > 0 ? "+" : "";
      return h("span", `${sign}${c.storageDeltaPct}%`);
    },
  },
  {
    title: t("cardinality.changes.approvedBy"),
    subtitle: t("cardinality.changes.approvedBySub"),
    key: "approvedBy",
    width: 220,
    ellipsis: { tooltip: true },
    render: (row: CardinalityChange) => h("span", { class: "mono" }, row.approvedBy ?? "—"),
  },
  {
    title: t("cardinality.changes.decidedAt"),
    subtitle: t("cardinality.changes.decidedAtSub"),
    key: "createdAt",
    width: 190,
    render: (row: CardinalityChange) => timeCell(row.createdAt),
  },
]);

const scrollX = 190 + 190 + 100 + 120 + 130 + 140 + 220 + 190;
</script>

<template>
  <TfoDataTable
    :title="t('cardinality.changes.title')"
    :subtitle="t('cardinality.changes.subtitle')"
    icon="carbon:document-tasks"
    show-count
    :count-label="t('cardinality.changes.countLabel')"
    :columns="columns"
    :data="props.changes"
    :loading="props.loading"
    :row-key="(row: CardinalityChange) => row.id"
    :scroll-x="scrollX"
    searchable
    :search-placeholder="t('cardinality.changes.searchPlaceholder')"
    exportable
    export-filename="cardinality-changes"
  />
</template>
