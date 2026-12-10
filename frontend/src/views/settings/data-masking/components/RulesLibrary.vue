<template>
  <div class="rules-library">
    <!-- ── Framework filter (before the table) ─────────────────────────────── -->
    <TfoFilterSection
      :title="t('settings.dataMasking.library.filterSection.title')"
      icon="filter"
    >
      <template #actions>
        <TfoBadge :variant="filteredTemplates.length > 0 ? 'success' : 'error'">
          {{ filteredTemplates.length }} / {{ totalCount }}
        </TfoBadge>
        <TfoBadge variant="info">
          {{ t('settings.dataMasking.library.ruleCountLabel', { n: totalRuleCount }) }}
        </TfoBadge>
        <div class="filter-buttons">
          <NButton
            type="primary"
            size="small"
            @click="applyFilters"
          >
            <template #icon>
              <TfoIcon icon="carbon:checkmark" />
            </template>
            {{ t('common.apply') }}
          </NButton>
          <NButton
            ghost
            size="small"
            class="filter-btn-ghost"
            @click="resetFilters"
          >
            <template #icon>
              <TfoIcon icon="carbon:restart" />
            </template>
            {{ t('common.refresh') }}
          </NButton>
        </div>
      </template>

      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:rule" /> {{ t('settings.dataMasking.library.col.framework') }}
          </label>
          <TfoSelect
            v-model:value="activeFramework"
            :options="frameworkOptions"
            :render-label="renderFrameworkLabel"
            :render-tag="renderFrameworkTag"
            :placeholder="t('settings.dataMasking.library.allFrameworks')"
            multiple
            clearable
            size="small"
            class="filter-select"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:toggle-right" /> {{ t('settings.dataMasking.library.col.default') }}
          </label>
          <TfoSelect
            v-model:value="activeStatus"
            :options="statusOptions"
            size="small"
            class="filter-select"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:search" /> {{ t('common.search') }}
          </label>
          <TfoTextInput
            v-model:value="search"
            clearable
            size="small"
            class="filter-select"
            :placeholder="t('settings.dataMasking.library.searchPlaceholder')"
          />
        </div>
      </div>
    </TfoFilterSection>

    <!-- ── Templates datatable (table + grid views via built-in toggle) ─────── -->
    <TfoDataTable
      :columns="columns"
      :data="filteredTemplates"
      :row-key="rowKeyFn"
      :title="t('settings.dataMasking.library.title')"
      :subtitle="t('settings.dataMasking.library.title.subtitle')"
      icon="carbon:template"
      show-count
      :count-label="t('settings.dataMasking.library.title')"
      searchable
      :search-placeholder="t('settings.dataMasking.library.searchPlaceholder')"
      exportable
      :export-data="exportRows"
      :export-filename="exportFilename"
      :scroll-x="1060"
      empty-icon="carbon:policy"
      :empty-title="t('settings.dataMasking.library.emptyTitle')"
      :empty-description="t('settings.dataMasking.library.emptyDescription')"
    >
      <template #grid-item="{ row }">
        <TfoDataGridCard
          :icon="getFrameworkMeta((row as MaskingPolicyTemplate).framework)?.icon ?? 'carbon:policy'"
          :icon-color="getFrameworkMeta((row as MaskingPolicyTemplate).framework)?.color ?? '#6366f1'"
          :title="(row as MaskingPolicyTemplate).name"
          :description="(row as MaskingPolicyTemplate).description"
          :actions="templateActions(row as MaskingPolicyTemplate)"
          :footer-info="[{
            icon: 'carbon:filter',
            text: t('settings.dataMasking.library.cardRuleCount', { n: (row as MaskingPolicyTemplate).rules.length }, (row as MaskingPolicyTemplate).rules.length),
          }]"
          :clickable="false"
          @action="(key) => handleTemplateAction(key, row as MaskingPolicyTemplate)"
        >
          <template #tags>
            <n-tag
              :bordered="false"
              size="tiny"
              :type="(row as MaskingPolicyTemplate).defaultEnabled ? 'success' : 'warning'"
            >
              {{ (row as MaskingPolicyTemplate).defaultEnabled ? t('settings.dataMasking.library.enabled') : t('settings.dataMasking.library.disabled') }}
            </n-tag>
            <n-tag
              v-for="reg in (row as MaskingPolicyTemplate).regulations.slice(0, 3)"
              :key="reg"
              :bordered="false"
              size="tiny"
              :type="regTagType(reg)"
            >
              {{ reg }}
            </n-tag>
            <n-tag
              v-if="(row as MaskingPolicyTemplate).regulations.length > 3"
              :bordered="false"
              size="tiny"
              type="default"
            >
              +{{ (row as MaskingPolicyTemplate).regulations.length - 3 }}
            </n-tag>
          </template>
        </TfoDataGridCard>
      </template>
    </TfoDataTable>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, h } from "vue";
import { useI18n } from "vue-i18n";
import { NButton, NTag, NSpace } from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import { TfoSelect, TfoTextInput, TfoFilterSection, TfoBadge, createActionColumn } from "@/platform";
import TfoDataGridCard, { type GridCardAction } from "@/platform/components/data/TfoDataGridCard.vue";
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import RuleExpandRow from "./RuleExpandRow.vue";
import { getExportFilename } from "@/utils";
import { getAllTemplates } from "@/utils/telemetry/pii-masking/rules-library";
import type { MaskingPolicyTemplate } from "@/utils/telemetry/pii-masking/rules-library";
import {
  MaskingFramework,
  FrameworkDisplayConfigs,
} from "@/utils/telemetry/pii-masking/rules-library";

const props = defineProps<{ canWrite: boolean }>();
const emit = defineEmits<{
  "use-template": [template: MaskingPolicyTemplate];
}>();

const { t } = useI18n();

// ─── State (framework multi-select + default-status single-select + search) ─────
const activeFramework = ref<MaskingFramework[]>([]);
const activeStatus = ref<"all" | "enabled" | "disabled">("all");
const search = ref("");

// ─── Framework select options ──────────────────────────────────────────────────
const frameworkOptions = FrameworkDisplayConfigs.map((f) => ({
  label: f.name,
  value: f.id,
}));

// Default-enabled single-select (all / enabled / disabled) — reuses existing keys.
const statusOptions = computed(() => [
  { label: t("settings.dataMasking.filters.allStatuses"), value: "all" },
  { label: t("settings.dataMasking.library.enabled"), value: "enabled" },
  { label: t("settings.dataMasking.library.disabled"), value: "disabled" },
]);

function openUrl(url: string) {
  window.open(url, "_blank");
}

// Grid-card overflow menu for a template (mirrors the table action column).
function templateActions(tpl: MaskingPolicyTemplate): GridCardAction[] {
  return [
    {
      key: "view",
      label: t("settings.dataMasking.library.viewSpec"),
      icon: "carbon:launch",
      disabled: !tpl.referenceUrl,
    },
    {
      key: "use",
      label: t("settings.dataMasking.library.useTemplate"),
      icon: "carbon:add",
      disabled: !props.canWrite,
    },
  ];
}

function handleTemplateAction(key: string, tpl: MaskingPolicyTemplate) {
  if (key === "view" && tpl.referenceUrl) openUrl(tpl.referenceUrl);
  if (key === "use") emit("use-template", tpl);
}

function rowKeyFn(row: MaskingPolicyTemplate) {
  return row.id;
}

function renderFrameworkLabel(option: { label: string; value: string }) {
  const meta = getFrameworkMeta(option.value as MaskingFramework);
  return h("div", { style: "display:inline-flex;align-items:center;gap:6px;line-height:1" }, [
    h(TfoIcon, { icon: meta?.icon ?? "carbon:policy", style: `color:${meta?.color ?? "#6366f1"};font-size:14px;flex-shrink:0` }),
    h("span", option.label),
  ]);
}

function renderFrameworkTag({ option }: { option: { label?: string | ((option: any, selected: boolean) => any); value?: string | number }; handleClose: () => void }) {
  const labelStr = typeof option.label === "string" ? option.label : String(option.value ?? "");
  const meta = getFrameworkMeta(option.value as MaskingFramework);
  return h("div", {
    style: "display:inline-flex;align-items:center;gap:5px;padding:0 4px;max-width:140px",
    onClick: (e: MouseEvent) => e.stopPropagation(),
  }, [
    h(TfoIcon, { icon: meta?.icon ?? "carbon:policy", style: `color:${meta?.color ?? "#6366f1"};font-size:13px;flex-shrink:0` }),
    h("span", { style: "overflow:hidden;text-overflow:ellipsis;white-space:nowrap" }, labelStr),
  ]);
}

// ─── Filtered templates (framework filter only — search is owned by TfoDataTable) ─
const totalCount = computed(() => getAllTemplates().length);

const filteredTemplates = computed<MaskingPolicyTemplate[]>(() => {
  let list = getAllTemplates();
  if (activeFramework.value.length)
    list = list.filter((tpl) => activeFramework.value.includes(tpl.framework));
  if (activeStatus.value !== "all")
    list = list.filter((tpl) =>
      activeStatus.value === "enabled" ? tpl.defaultEnabled : !tpl.defaultEnabled,
    );
  const q = search.value.trim().toLowerCase();
  if (q)
    list = list.filter((tpl) =>
      `${tpl.name} ${tpl.description ?? ""} ${tpl.regulations.join(" ")}`
        .toLowerCase()
        .includes(q),
    );
  return list;
});

const totalRuleCount = computed(() =>
  filteredTemplates.value.reduce((s, tpl) => s + tpl.rules.length, 0),
);

// ─── Export (curated flat rows for the TfoDataTable CSV/JSON toolbar) ────────────
const exportFilename = getExportFilename("pii-masking-rules-library");
const exportRows = computed(() =>
  filteredTemplates.value.map((tpl) => ({
    name: tpl.name,
    framework: tpl.framework,
    rules: tpl.rules.length,
    defaultEnabled: tpl.defaultEnabled,
    regulations: tpl.regulations.join("; "),
  })),
);

// ─── Helpers ───────────────────────────────────────────────────────────────────
function getFrameworkMeta(id: MaskingFramework) {
  return FrameworkDisplayConfigs.find((f) => f.id === id);
}

// Deterministic tag type per regulation name (cycles through palette)
const REG_TAG_TYPES = [
  "info",
  "success",
  "warning",
  "error",
  "default",
] as const;
type TagType = (typeof REG_TAG_TYPES)[number];
function regTagType(reg: string): TagType {
  let hash = 0;
  for (const c of reg) hash = (hash * 31 + c.charCodeAt(0)) & 0xffff;
  return REG_TAG_TYPES[hash % REG_TAG_TYPES.length];
}

// ─── Expand render ─────────────────────────────────────────────────────────────
function renderExpand(row: MaskingPolicyTemplate) {
  return h(RuleExpandRow, { rules: row.rules });
}

// ─── Table columns (title + subtitle two-line headers) ──────────────────────────
type LibraryColumn = DataTableColumns<MaskingPolicyTemplate>[number] & { subtitle?: string };

const columns = computed<LibraryColumn[]>(() => [
  { type: "expand", expandable: () => true, renderExpand } as LibraryColumn,

  {
    key: "name",
    title: t("settings.dataMasking.library.col.template"),
    subtitle: t("settings.dataMasking.library.col.templateSub"),
    minWidth: 280,
    ellipsis: false,
    sorter: (a, b) => a.name.localeCompare(b.name),
    defaultSortOrder: "ascend",
    render(row) {
      const meta = getFrameworkMeta(row.framework)
      return h("div", { style: { display: "flex", alignItems: "center", gap: "10px", padding: "2px 0" } }, [
        h("div", {
          style: {
            flexShrink: 0,
            width: "36px",
            height: "36px",
            borderRadius: "8px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: (meta?.color ?? "#6366f1") + "15",
            color: meta?.color ?? "#6366f1",
          },
        }, [
          h(TfoIcon, { icon: meta?.icon ?? "carbon:policy" }),
        ]),
        h("div", { style: { display: "flex", flexDirection: "column", gap: "2px", minWidth: 0, whiteSpace: "normal", wordBreak: "break-word" } }, [
          h("span", { style: { fontSize: "14px", fontWeight: 500 } }, row.name),
          h("span", { style: { fontSize: "11px", fontWeight: 400, opacity: 0.55 } }, row.description ?? ""),
        ]),
      ]);
    },
  },

  {
    key: "framework",
    title: t("settings.dataMasking.library.col.framework"),
    subtitle: t("settings.dataMasking.library.col.frameworkSub"),
    width: 170,
    align: "center",
    sorter: (a, b) => a.framework.localeCompare(b.framework),
    render(row) {
      const meta = getFrameworkMeta(row.framework);
      return h("div", {
        style: {
          display: "inline-flex",
          alignItems: "center",
          gap: "5px",
          padding: "2px 8px",
          borderRadius: "6px",
          fontSize: "12px",
          fontWeight: 600,
          whiteSpace: "nowrap",
          background: (meta?.color ?? "#6366f1") + "18",
          color: meta?.color ?? "#6366f1",
        },
      }, [
        h(TfoIcon, { icon: meta?.icon ?? "carbon:policy", style: "font-size:13px;flex-shrink:0;vertical-align:middle" }),
        h("span", meta?.name ?? row.framework),
      ]);
    },
  },

  {
    key: "rulesCount",
    title: t("settings.dataMasking.library.col.rules"),
    subtitle: t("settings.dataMasking.library.col.rulesSub"),
    width: 110,
    align: "center",
    sorter: (a, b) => a.rules.length - b.rules.length,
    render(row) {
      return h(
        NTag,
        { bordered: false, size: "small", type: "info" },
        { default: () => String(row.rules.length) },
      );
    },
  },

  {
    key: "defaultEnabled",
    title: t("settings.dataMasking.library.col.default"),
    subtitle: t("settings.dataMasking.library.col.defaultSub"),
    width: 130,
    align: "center",
    render(row) {
      return h(
        NTag,
        {
          bordered: false,
          size: "small",
          type: row.defaultEnabled ? "success" : "warning",
        },
        { default: () => (row.defaultEnabled ? t("settings.dataMasking.library.enabled") : t("settings.dataMasking.library.disabled")) },
      );
    },
  },

  {
    key: "regulations",
    title: t("settings.dataMasking.library.col.regulations"),
    subtitle: t("settings.dataMasking.library.col.regulationsSub"),
    minWidth: 220,
    ellipsis: false,
    render(row) {
      const shown = row.regulations.slice(0, 3);
      const extras = row.regulations.length - 3;
      return h(
        NSpace,
        { size: [4, 4], wrap: true },
        {
          default: () => [
            ...shown.map((r: string) =>
              h(
                NTag,
                { bordered: false, size: "tiny", key: r, type: regTagType(r) },
                { default: () => r },
              ),
            ),
            extras > 0
              ? h(
                  NTag,
                  { bordered: false, size: "tiny", type: "default" },
                  { default: () => `+${extras}` },
                )
              : null,
          ],
        },
      );
    },
  },

  // Standard right-pinned action column (TFO standard width — 100px inline
  // mode for ≤2 actions) instead of the hand-rolled wide cell that left a
  // large empty gap in the last column.
  createActionColumn<MaskingPolicyTemplate>(
    [
      {
        // Rows without a reference URL are guarded in the handler below.
        key: "view",
        icon: "carbon:launch",
        label: t("settings.dataMasking.library.viewSpec"),
      },
      {
        key: "use",
        icon: "carbon:add",
        label: t("settings.dataMasking.library.useTemplate"),
        disabled: !props.canWrite,
      },
    ],
    (key, row) => {
      if (key === "view" && row.referenceUrl)
        window.open(row.referenceUrl, "_blank");
      if (key === "use") emit("use-template", row);
    },
    { title: t("settings.dataMasking.library.col.actions") },
  ),
]);

function applyFilters() {
}

function resetFilters() {
  activeFramework.value = [];
  activeStatus.value = "all";
  search.value = "";
}
</script>

<style scoped lang="scss" src="@/styles/sfc/views/settings/data-masking/components/RulesLibrary.scss"></style>
