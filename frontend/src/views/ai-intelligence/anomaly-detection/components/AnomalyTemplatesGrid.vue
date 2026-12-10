<script setup lang="ts">
import { h, computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import type { DataTableColumn } from "naive-ui";
import { NTag, NButton, NTooltip } from "naive-ui";
import { TfoTextInput } from "@/platform";
import { bs, signalColors } from "./anomalyBadges";
import type { RuleTemplate } from "./anomalyBadges";

const props = defineProps<{
  templates: RuleTemplate[];
  categories: string[];
  selectedCategory: string;
  canWrite: boolean;
  pageSize: number;
}>();

const searchQuery = defineModel<string>("search", { default: "" });

const emit = defineEmits<{
  "update:selectedCategory": [category: string];
  "use-template": [template: RuleTemplate];
}>();

const { t } = useI18n();

const templateColumns = computed<DataTableColumn<RuleTemplate>[]>(() => [
  {
    title: t("aiIntelligence.anomaly.templatesGrid.columns.name"),
    subtitle: t("aiIntelligence.anomaly.templatesGrid.columns.nameSub"),
    key: "name",
    minWidth: 280,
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
                fontSize: "12px",
                color: "var(--n-text-color-3)",
                whiteSpace: "normal",
              },
            },
            row.description,
          ),
        ],
      ),
  },
  {
    title: t("aiIntelligence.anomaly.templatesGrid.columns.category"),
    subtitle: t("aiIntelligence.anomaly.templatesGrid.columns.categorySub"),
    key: "category",
    width: 130,
    sorter: (a, b) => a.category.localeCompare(b.category),
    render: (row) =>
      h(
        NTag,
        { size: "small", bordered: false, type: "info" },
        { default: () => row.category },
      ),
  },
  {
    title: t("aiIntelligence.anomaly.templatesGrid.columns.signal"),
    subtitle: t("aiIntelligence.anomaly.templatesGrid.columns.signalSub"),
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
    title: t("aiIntelligence.anomaly.templatesGrid.columns.method"),
    subtitle: t("aiIntelligence.anomaly.templatesGrid.columns.methodSub"),
    key: "detectionMethod",
    width: 110,
    render: (row) =>
      h(
        NTag,
        { size: "small", bordered: false },
        { default: () => row.detectionMethod },
      ),
  },
  {
    title: t("aiIntelligence.anomaly.templatesGrid.columns.tags"),
    subtitle: t("aiIntelligence.anomaly.templatesGrid.columns.tagsSub"),
    key: "tags",
    minWidth: 180,
    render: (row) =>
      h(
        "div",
        { style: { display: "flex", gap: "4px", flexWrap: "wrap" } },
        row.tags.map((tag) =>
          h(
            NTag,
            { size: "small", bordered: false, key: tag },
            { default: () => tag },
          ),
        ),
      ),
  },
  {
    title: t("aiIntelligence.anomaly.templatesGrid.columns.action"),
    subtitle: t("aiIntelligence.anomaly.templatesGrid.columns.actionSub"),
    key: "action",
    width: 130,
    fixed: "right" as const,
    align: "center",
    render: (row) => {
      if (!props.canWrite)
        return h(
          NTooltip,
          { trigger: "hover" },
          {
            trigger: () =>
              h(
                NButton,
                { size: "small", type: "primary", disabled: true },
                {
                  default: () =>
                    t("aiIntelligence.anomaly.templatesGrid.useTemplate"),
                },
              ),
            default: () => t("aiIntelligence.common.requiresWrite"),
          },
        );
      return h(
        NButton,
        {
          size: "small",
          type: "primary",
          ghost: true,
          onClick: () => emit("use-template", row),
        },
        {
          icon: () => h(TfoIcon, { icon: "carbon:add", size: 14 }),
          default: () =>
            t("aiIntelligence.anomaly.templatesGrid.useTemplate"),
        },
      );
    },
  },
]);
</script>

<template>
  <div>
    <div class="table-actions">
      <TfoTextInput
        v-model:value="searchQuery"
        :placeholder="t('aiIntelligence.anomaly.templatesGrid.searchPlaceholder')"
        size="small"
        clearable
        class="search-input"
      >
        <template #prefix>
          <TfoIcon icon="carbon:search" />
        </template>
      </TfoTextInput>
      <div class="category-filters">
        <n-button
          v-for="cat in categories"
          :key="cat"
          size="small"
          :type="selectedCategory === cat ? 'primary' : 'default'"
          @click="emit('update:selectedCategory', cat)"
        >
          {{ cat === "all" ? t('aiIntelligence.anomaly.templatesGrid.allCategories') : cat }}
        </n-button>
      </div>
    </div>
    <div class="section-content">
      <TfoDataTable
        :columns="templateColumns"
        :data="templates"
        :row-key="(row: RuleTemplate) => row.id"
        size="small"
        :scroll-x="950"
        :page-size="pageSize"
        show-count
        :count-label="t('aiIntelligence.shared.records')"
        exportable
        export-filename="ai-anomaly-templates"
      />
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/ai-intelligence/anomaly-detection/components/AnomalyTemplatesGrid.scss"></style>
