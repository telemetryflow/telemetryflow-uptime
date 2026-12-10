<script setup lang="ts">
/**
 * CardinalityRecommendationsTable — tier recommendations with approve/reject
 * workflow (CRD30003, Wave 4). Each row shows the policy recommendation, a
 * heuristic cost estimate, the hysteresis (sustained) gate, and the latest
 * audit decision. Approve/reject are gated on `cardinality:manage` and record
 * an audit entry — nothing is auto-applied.
 */
import { computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import type { DataTableColumn } from "naive-ui";
import { TfoDataTable, createActionColumn } from "@/platform";
import type { CardinalityRecommendation } from "@/api/cardinality";

const { t } = useI18n();

const props = defineProps<{
  recommendations: CardinalityRecommendation[];
  loading?: boolean;
  canManage?: boolean;
}>();

const emit = defineEmits<{
  approve: [row: CardinalityRecommendation];
  reject: [row: CardinalityRecommendation];
}>();

const TIER_TYPE: Record<string, "success" | "info" | "warning" | "default" | "error"> = {
  T1: "success",
  T2: "info",
  T3: "warning",
  T4: "default",
  T5: "error",
};
const PRIORITY_TYPE: Record<string, "error" | "warning" | "default"> = {
  high: "error",
  medium: "warning",
  low: "default",
};
const DECISION_TYPE: Record<string, "success" | "error" | "warning" | "default" | "info"> = {
  approved: "success",
  rejected: "error",
  proposed: "warning",
  applied: "info",
  rolled_back: "default",
  none: "default",
};

function formatBytes(bytes: number): string {
  const sign = bytes < 0 ? "-" : bytes > 0 ? "+" : "";
  const abs = Math.abs(bytes);
  if (abs < 1024) return `${sign}${abs} B`;
  if (abs < 1024 * 1024) return `${sign}${(abs / 1024).toFixed(1)} KB`;
  if (abs < 1024 * 1024 * 1024) return `${sign}${(abs / 1024 / 1024).toFixed(1)} MB`;
  return `${sign}${(abs / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

const baseColumns = computed(() => [
  {
    title: t("cardinality.table.column"),
    subtitle: t("cardinality.table.columnSub"),
    key: "columnName",
    width: 180,
    ellipsis: { tooltip: true },
    sorter: (a: CardinalityRecommendation, b: CardinalityRecommendation) =>
      a.columnName.localeCompare(b.columnName),
    render: (row: CardinalityRecommendation) => h("span", { class: "mono" }, row.columnName),
  },
  {
    title: t("cardinality.table.tableName"),
    subtitle: t("cardinality.table.tableNameSub"),
    key: "tableName",
    width: 170,
    ellipsis: { tooltip: true },
    render: (row: CardinalityRecommendation) => h("span", { class: "mono" }, row.tableName),
  },
  {
    title: t("cardinality.rec.current"),
    subtitle: t("cardinality.rec.currentSub"),
    key: "currentTier",
    width: 100,
    align: "center" as const,
    render: (row: CardinalityRecommendation) =>
      h(NTag, { size: "small", bordered: false, type: TIER_TYPE[row.currentTier] ?? "default" }, () => row.currentTier),
  },
  {
    title: t("cardinality.rec.recommended"),
    subtitle: t("cardinality.rec.recommendedSub"),
    key: "recommendedTier",
    width: 120,
    align: "center" as const,
    render: (row: CardinalityRecommendation) =>
      h(NTag, { size: "small", bordered: false, type: TIER_TYPE[row.recommendedTier] ?? "default" }, () => row.recommendedTier),
  },
  {
    title: t("cardinality.rec.priority"),
    subtitle: t("cardinality.rec.prioritySub"),
    key: "priority",
    width: 100,
    align: "center" as const,
    sorter: (a: CardinalityRecommendation, b: CardinalityRecommendation) =>
      a.priority.localeCompare(b.priority),
    render: (row: CardinalityRecommendation) =>
      h(NTag, { size: "small", bordered: false, type: PRIORITY_TYPE[row.priority] ?? "default" }, () =>
        t(`cardinality.priority.${row.priority}`),
      ),
  },
  {
    title: t("cardinality.rec.cost"),
    subtitle: t("cardinality.rec.costSub"),
    key: "cost",
    width: 200,
    render: (row: CardinalityRecommendation) => {
      const c = row.costEstimate;
      if (!c) return h("span", "—");
      const type = c.direction === "increase" ? "warning" : c.direction === "decrease" ? "success" : "default";
      return h("div", { class: "cardinality-cost-cell" }, [
        h(NTag, { size: "small", bordered: false, type }, () => formatBytes(c.storageDeltaBytes)),
        h(
          "span",
          { class: "cardinality-cost-scan" },
          ` ${t("cardinality.rec.scan")}: ${c.scanReductionPct > 0 ? "-" : c.scanReductionPct < 0 ? "+" : ""}${Math.abs(c.scanReductionPct)}%`,
        ),
      ]);
    },
  },
  {
    title: t("cardinality.rec.status"),
    subtitle: t("cardinality.rec.statusSub"),
    key: "status",
    width: 160,
    render: (row: CardinalityRecommendation) => {
      const status = row.decisionStatus ?? "none";
      const nodes = [];
      if (status && status !== "none") {
        nodes.push(
          h(NTag, { size: "small", bordered: false, type: DECISION_TYPE[status] ?? "default" }, () =>
            t(`cardinality.decision.${status}`),
          ),
        );
      } else {
        nodes.push(
          h(
            NTag,
            {
              size: "small",
              bordered: false,
              type: row.sustained ? "success" : "warning",
              title: row.hysteresisReason ?? "",
            },
            () => t(row.sustained ? "cardinality.rec.sustained" : "cardinality.rec.pending"),
          ),
        );
      }
      return h("div", nodes);
    },
  },
  {
    title: t("cardinality.rec.reason"),
    subtitle: t("cardinality.rec.reasonSub"),
    key: "reason",
    width: 340,
    ellipsis: { tooltip: true },
    render: (row: CardinalityRecommendation) => h("span", row.reason),
  },
]);

const columns = computed(() => {
  const cols: DataTableColumn<CardinalityRecommendation>[] = [...baseColumns.value];
  if (props.canManage) {
    cols.push(
      createActionColumn<CardinalityRecommendation>(
        [
          { key: "approve", icon: "checkmark", label: t("cardinality.rec.approve") },
          { key: "reject", icon: "close", label: t("cardinality.rec.reject"), danger: true },
        ],
        (key, row) => (key === "approve" ? emit("approve", row) : emit("reject", row)),
        { title: t("cardinality.rec.actionTitle"), width: 120, mode: "inline" },
      ),
    );
  }
  return cols;
});

const scrollX = computed(
  () => 180 + 170 + 100 + 120 + 100 + 200 + 160 + 340 + (props.canManage ? 120 : 0),
);
</script>

<template>
  <TfoDataTable
    :title="t('cardinality.rec.title')"
    :subtitle="t('cardinality.rec.subtitle')"
    icon="carbon:idea"
    show-count
    :count-label="t('cardinality.rec.countLabel')"
    :columns="columns"
    :data="props.recommendations"
    :loading="props.loading"
    :row-key="(row: CardinalityRecommendation) => `${row.tableName}.${row.columnName}`"
    :scroll-x="scrollX"
    searchable
    :search-placeholder="t('cardinality.rec.searchPlaceholder')"
    exportable
    export-filename="cardinality-recommendations"
  />
</template>
