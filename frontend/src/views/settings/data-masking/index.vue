<template>
  <div class="page data-masking-view">
    <!-- ─── Page Header ────────────────────────────────────────────────── -->
    <TfoPageHeader
      :title="t('page.dataMasking.title')"
      icon="carbon:locked"
      :subtitle="t('page.dataMasking.subtitle')"
    >
      <template #actions>
        <n-button
          v-if="canWrite"
          type="primary"
          :disabled="store.loading"
          @click="openCreateModal"
        >
          <template #icon>
            <TfoIcon icon="carbon:add" />
          </template>
          {{ t('settings.dataMasking.actions.newPolicy') }}
        </n-button>
      </template>
    </TfoPageHeader>

    <!-- ─── Stat Panels ───────────────────────────────────────────────── -->
    <div class="grid grid--stats">
      <TfoStatCard
        v-for="stat in statCards"
        :key="stat.title"
        :label="stat.title"
        :value="String(stat.value)"
        :icon="stat.icon"
        :accent="(stat.color as 'primary' | 'success' | 'warning' | 'error' | 'info' | 'default')"
        :value-color="stat.valueColor"
      />
    </div>

    <!-- ─── Error ─────────────────────────────────────────────────────── -->
    <n-alert
      v-if="store.error"
      type="error"
      closable
      class="error-alert"
      @close="store.clearError()"
    >
      {{ store.error }}
    </n-alert>

    <!-- ─── Tabs ──────────────────────────────────────────────────────── -->
    <n-tabs
      v-model:value="activeTab"
      type="segment"
      animated
      class="main-tabs"
    >
      <n-tab-pane name="my-policies">
        <template #tab>
          <span class="tab-label">
            <TfoIcon icon="carbon:policy" />
            {{ t('settings.dataMasking.tabs.myPolicies') }}
          </span>
        </template>
      </n-tab-pane>
      <n-tab-pane name="rules-library">
        <template #tab>
          <span class="tab-label">
            <TfoIcon icon="carbon:template" />
            {{ t('settings.dataMasking.tabs.rulesLibrary') }}
            <n-tag
              :bordered="false"
              size="tiny"
              type="info"
              class="tab-badge"
            >{{ totalTemplateCount }}</n-tag>
          </span>
        </template>
      </n-tab-pane>
    </n-tabs>

    <!-- ─── Rules Library panel ──────────────────────────────────────── -->
    <template v-if="activeTab === 'rules-library'">
      <RulesLibrary
        :can-write="canWrite"
        @use-template="handleUseTemplate"
      />
    </template>

    <!-- ─── My Policies: Filters → Policy List ───────────────────────── -->
    <template v-if="activeTab === 'my-policies'">
      <!-- Filters (before the datatable) -->
      <TfoFilterSection
        :title="t('settings.dataMasking.library.filterSection.title')"
        icon="filter"
      >
        <template #actions>
          <TfoBadge :variant="store.total > 0 ? 'info' : 'default'">
            {{ t('settings.dataMasking.policyCount', { n: store.total }, store.total) }}
          </TfoBadge>
          <div class="filter-buttons">
            <n-button
              type="primary"
              size="small"
              @click="handleFilterChange"
            >
              <template #icon>
                <TfoIcon icon="carbon:checkmark" />
              </template>
              {{ t('common.apply') }}
            </n-button>
            <n-button
              ghost
              size="small"
              class="filter-btn-ghost"
              @click="handleResetFilters"
            >
              <template #icon>
                <TfoIcon icon="carbon:restart" />
              </template>
              {{ t('common.refresh') }}
            </n-button>
          </div>
        </template>

        <div class="filter-row">
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:status-change" /> {{ t('settings.dataMasking.table.status') }}
            </label>
            <TfoSelect
              v-model:value="filterEnabled"
              :options="enabledOptions"
              :placeholder="t('settings.dataMasking.filters.allStatuses')"
              size="small"
              class="filter-select"
              multiple
              clearable
              @update:value="handleFilterChange"
            />
          </div>
          <div class="filter-item">
            <label class="filter-label">
              <TfoIcon icon="carbon:search" /> {{ t('common.search') }}
            </label>
            <TfoTextInput
              v-model:value="filterSearch"
              clearable
              size="small"
              class="filter-select"
              :placeholder="t('common.searchPlaceholder')"
              @update:value="handleSearchInput"
              @keyup.enter="handleFilterChange"
            />
          </div>
        </div>
      </TfoFilterSection>

      <!-- Distribution graph (BarChart) — AFTER filter, BEFORE table -->
      <TfoSectionCard
        :title="t('page.dataMasking.chart.title')"
        icon="carbon:chart-bar"
      >
        <TfoChartPanel
          widget-id="DMS10050"
          signal="events"
          icon="chart-bar"
          unit="rules"
          chart-type="bar"
          :title="t('page.dataMasking.chart.title')"
          :subtitle="t('page.dataMasking.chart.subtitle')"
          :description="t('page.dataMasking.chart.subtitle')"
          :option="maskingChartOption"
          :loading="store.loading"
          show-query-bar
          :query-collapsed="true"
        />
      </TfoSectionCard>

      <!-- Policy List datatable -->
      <TfoDataTable
        :columns="tableColumns"
        :data="store.policies"
        :loading="store.loading"
        :title="t('settings.dataMasking.policyList.title')"
        :subtitle="t('settings.dataMasking.policyList.title.subtitle')"
        icon="carbon:policy"
        show-count
        :count-label="t('settings.dataMasking.policyList.title')"
        searchable
        :search-placeholder="t('common.searchPlaceholder')"
        exportable
        :export-filename="exportFilename"
        remote
        :item-count="store.total"
        :page="store.page"
        :page-size="store.pageSize"
        :scroll-x="820"
        empty-icon="carbon:locked"
        :empty-title="t('settings.dataMasking.empty.title')"
        :empty-description="t('settings.dataMasking.empty.description')"
        @update:page="handlePageChange"
        @update:page-size="handlePageSizeChange"
      >
        <template #grid-item="{ row }">
          <PolicyCard
            :policy="(row as MaskingPolicy)"
            :saving="store.saving"
            :can-write="canWrite"
            :can-delete="canDelete"
            :can-manage="canManage"
            @toggle="handleToggle"
            @edit="openEditModal"
            @delete="handleDelete"
            @test="openTestPanel"
          />
        </template>
      </TfoDataTable>
    </template>

    <!-- ─── Create / Edit Modal ──────────────────────────────────────── -->
    <PolicyFormModal
      v-if="showModal"
      :policy="editingPolicy"
      :template="templateToApply"
      :builtin-patterns="store.builtinPatterns"
      :saving="store.saving"
      @submit="handleModalSubmit"
      @close="closeModal"
      @test-rule="handleTestRuleFromModal"
    />

    <!-- ─── Test Panel — standard TFO right-side detail drawer (Uptime ref) ── -->
    <TfoDetailPanel
      :title="testingPolicy ? `${t('settings.dataMasking.testPanel.title')} — ${testingPolicy.name}` : t('settings.dataMasking.testPanel.title')"
      icon="carbon:play"
    >
      <template
        v-if="testingPolicy"
        #stats
      >
        <TfoStatCard
          v-for="c in testKpiCards"
          :key="c.label"
          size="small"
          :label="c.label"
          :value="c.value"
          :icon="c.icon"
          :value-color="c.valueColor"
        />
      </template>

      <TestRulePanel
        v-if="testingPolicy"
        :policy="testingPolicy"
        :builtin-patterns="store.builtinPatterns"
        :testing="store.testing"
        :do-test="store.testRule"
      />

      <template #foot>
        <n-button
        type="primary"
        ghost
          @click="showTestPanel = false"
        >
        <template #icon>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
        </n-button>
      </template>
    </TfoDetailPanel>
  </div>
</template>

<script setup lang="ts">
import { h, ref, computed, watch, onMounted, onUnmounted, defineAsyncComponent } from "vue";
import { useI18n } from "vue-i18n";
import {
  NButton,
  NAlert,
  NTag,
  NText,
  NTabs,
  NTabPane,
  useMessage,
  useDialog,
} from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import type { EChartsOption } from "echarts";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import TfoDetailPanel from '@/platform/components/overlays/TfoDetailPanel.vue';
import { useLayoutStore } from "@/platform/stores/layout";
import { TfoSelect, TfoTextInput, TfoFilterSection, TfoSectionCard, TfoBadge, timeCell } from "@/platform";
import TfoChartPanel from '@/platform/components/charts/TfoChartPanel.vue';
import TfoStatCard from '@/platform/components/cards/TfoStatCard.vue';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import TfoTableActionMenu, { type TableActionItem } from '@/platform/components/tables/TfoTableActionMenu.vue';
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import { useDataMaskingStore } from "@/store/data-masking";
import { usePermission } from "@/composables/usePermission";
import { getExportFilename } from "@/utils/export";
import type { MaskingPolicy, TestRuleRequest } from "@/types/data-masking";
import { getTotalTemplateCount as _getTotalTemplateCount } from "@/utils/telemetry/pii-masking/rules-library";
import type { MaskingPolicyTemplate } from "@/utils/telemetry/pii-masking/rules-library";

const PolicyCard = defineAsyncComponent(
  () => import("./components/PolicyCard.vue"),
);
const PolicyFormModal = defineAsyncComponent(
  () => import("./components/PolicyFormModal.vue"),
);
const TestRulePanel = defineAsyncComponent(
  () => import("./components/TestRulePanel.vue"),
);
const RulesLibrary = defineAsyncComponent(
  () => import("./components/RulesLibrary.vue"),
);

const { t } = useI18n();
const store = useDataMaskingStore();
const message = useMessage();
const dialog = useDialog();
const { can } = usePermission();

// ─── Permissions ─────────────────────────────────────────────────────────────
const canWrite = computed(() => can("data-masking:write"));
const canDelete = computed(() => can("data-masking:delete"));
const canManage = computed(() => can("data-masking:manage"));

// ─── Stat panels from registry ───────────────────────────────────────────────
const statCards = useStatPanelsFromRegistry(
  ["DMS20001", "DMS20002", "DMS20003", "DMS20004"],
  {
    DMS20001: computed(() => store.total),
    DMS20002: computed(() => store.enabledPolicies.length),
    DMS20003: computed(() => store.disabledPolicies.length),
    DMS20004: computed(() => store.totalActiveRules),
  },
  undefined,
  { sizeOverride: "default" },
);

// ─── Active tab ──────────────────────────────────────────────────────────────
const activeTab = ref<"my-policies" | "rules-library">("my-policies");
const totalTemplateCount = _getTotalTemplateCount();

// ─── Filters (multi-select status + name search; empty = all) ─────────────────
const filterEnabled = ref<string[]>([]);
const filterSearch = ref("");

const enabledOptions = computed(() => [
  { label: t("settings.dataMasking.status.active"), value: "true" },
  { label: t("settings.dataMasking.status.disabled"), value: "false" },
]);

// Map the multi-select status back to the store's tri-state boolean: exactly one
// selection filters to that value; none or both (every status) means no filter.
function enabledParam(): boolean | undefined {
  return filterEnabled.value.length === 1
    ? filterEnabled.value[0] === "true"
    : undefined;
}

// Server-side list params (status + name search) shared by every fetch path so
// pagination, Apply and the dropdown stay in sync.
function listParams() {
  const search = filterSearch.value.trim();
  return { enabled: enabledParam(), ...(search ? { search } : {}) };
}

// ── Distribution graph (BarChart after filter): active rules per policy ───────
const maskingChartOption = computed<EChartsOption>(() => {
  const rows = store.policies;
  const cats = rows.map((p) => p.name);
  return {
    tooltip: { trigger: "axis", axisPointer: { type: "shadow" }, confine: true },
    xAxis: {
      type: "category",
      data: cats,
      axisLabel: { fontSize: 10, interval: 0, rotate: cats.length > 6 ? 30 : 0 },
    },
    yAxis: { type: "value", minInterval: 1 },
    series: [
      {
        name: t("page.dataMasking.chart.series"),
        type: "bar",
        data: rows.map((p) => ({
          value: p.activeRuleCount,
          itemStyle: { color: p.enabled ? "#10b981" : "#94a3b8" },
        })),
      },
    ],
  };
});

// ─── Modal state ─────────────────────────────────────────────────────────────
const showModal = ref(false);
const editingPolicy = ref<MaskingPolicy | null>(null);
const templateToApply = ref<MaskingPolicyTemplate | null>(null);

// ─── Test panel state ─────────────────────────────────────────────────────────
const showTestPanel = ref(false);
const testingPolicy = ref<MaskingPolicy | null>(null);

// Bridge the test panel's local `show` with the global TfoDetailPanel open state
// (layout store) so the right-panel uses the standard TFO drawer (Uptime ref).
const layoutStore = useLayoutStore();
watch(showTestPanel, (v) => layoutStore.toggleDetailPanel(v));
watch(() => layoutStore.detailPanelOpen, (v) => { if (!v && showTestPanel.value) showTestPanel.value = false; });

// ─── Test panel KPI strip (Card Stat Panel small — 2×2) from real policy data ──
const testKpiCards = computed(() => {
  const p = testingPolicy.value;
  if (!p) return [];
  const disabledRules = Math.max(0, p.ruleCount - p.activeRuleCount);
  return [
    {
      label: t("settings.dataMasking.table.activeRules"),
      value: String(p.activeRuleCount),
      icon: "carbon:checkmark-filled",
      valueColor: p.activeRuleCount > 0 ? "#10b981" : "#94a3b8",
    },
    {
      label: t("settings.dataMasking.table.totalRules"),
      value: String(p.ruleCount),
      icon: "carbon:list-numbered",
      valueColor: "#3b82f6",
    },
    {
      label: t("settings.dataMasking.stats.disabledRules"),
      value: String(disabledRules),
      icon: "carbon:pause-filled",
      valueColor: disabledRules > 0 ? "#f59e0b" : "#94a3b8",
    },
    {
      label: t("settings.dataMasking.table.status"),
      value: p.enabled
        ? t("settings.dataMasking.status.active")
        : t("settings.dataMasking.status.disabled"),
      icon: p.enabled ? "carbon:play-filled" : "carbon:stop-filled",
      valueColor: p.enabled ? "#10b981" : "#ef4444",
    },
  ];
});

// ─── Lifecycle ───────────────────────────────────────────────────────────────
onMounted(async () => {
  await Promise.all([store.fetchPolicies(), store.fetchBuiltinPatterns()]);
});
onUnmounted(() => {
  if (searchTimer) clearTimeout(searchTimer);
});

// ─── Handlers ────────────────────────────────────────────────────────────────
function handleFilterChange() {
  // A filter/search change resets to the first page so results start at the top.
  store.setPage(1);
  store.fetchPolicies(listParams());
}

// Debounced search so typing doesn't fire a request per keystroke.
let searchTimer: ReturnType<typeof setTimeout> | null = null;
function handleSearchInput() {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => handleFilterChange(), 300);
}

function handleResetFilters() {
  filterEnabled.value = [];
  filterSearch.value = "";
  store.setPage(1);
  store.fetchPolicies();
}

function handlePageChange(p: number) {
  store.setPage(p);
  store.fetchPolicies(listParams());
}

function handlePageSizeChange(size: number) {
  store.pageSize = size;
  store.setPage(1);
  store.fetchPolicies(listParams());
}

function openCreateModal() {
  editingPolicy.value = null;
  showModal.value = true;
}

function handleUseTemplate(template: MaskingPolicyTemplate) {
  // Pre-populate the create modal with template rules; switch to My Policies tab
  editingPolicy.value = null;
  showModal.value = true;
  activeTab.value = "my-policies";
  // The PolicyFormModal receives the initial data via the policy prop being null.
  // We pass the template via a dedicated ref that PolicyFormModal reads.
  templateToApply.value = template;
}

function openEditModal(policy: MaskingPolicy) {
  editingPolicy.value = policy;
  showModal.value = true;
}

function closeModal() {
  showModal.value = false;
  editingPolicy.value = null;
  templateToApply.value = null;
}

async function handleModalSubmit(payload: any) {
  let result: MaskingPolicy | null;
  if (editingPolicy.value) {
    result = await store.updatePolicy(editingPolicy.value.id, payload);
    if (result) message.success(t("settings.dataMasking.messages.policyUpdated"));
  } else {
    result = await store.createPolicy(payload);
    if (result) message.success(t("settings.dataMasking.messages.policyCreated"));
  }
  if (result) closeModal();
}

async function handleToggle(id: string, enabled: boolean) {
  const ok = await store.togglePolicy(id, enabled);
  if (ok)
    message.success(
      enabled
        ? t("settings.dataMasking.messages.policyEnabled")
        : t("settings.dataMasking.messages.policyDisabled"),
    );
  else message.error(store.error ?? t("settings.dataMasking.messages.toggleFailed"));
}

function handleDelete(policy: MaskingPolicy) {
  dialog.warning({
    title: t("settings.dataMasking.deleteDialog.title"),
    content: t("settings.dataMasking.deleteDialog.content", { name: policy.name }),
    positiveText: t("settings.dataMasking.actions.delete"),
    negativeText: t("common.cancel"),
    onPositiveClick: async () => {
      const ok = await store.deletePolicy(policy.id);
      if (ok) message.success(t("settings.dataMasking.messages.policyDeleted"));
      else message.error(store.error ?? t("settings.dataMasking.messages.deleteFailed"));
    },
  });
}

function openTestPanel(policy: MaskingPolicy) {
  testingPolicy.value = policy;
  showTestPanel.value = true;
}

async function handleTestRuleFromModal(payload: TestRuleRequest) {
  return store.testRule(payload);
}

// ─── Export filename (base) for TfoDataTable toolbar ───────────────────────────
const exportFilename = getExportFilename("data-masking");

// ─── Table columns ────────────────────────────────────────────────────────────
function getRowActions(row: MaskingPolicy): TableActionItem[] {
  const actions: TableActionItem[] = [];
  if (canWrite.value) {
    actions.push({ key: "edit", icon: "carbon:edit", label: t("settings.dataMasking.actions.edit") });
  }
  actions.push({ key: "test", icon: "carbon:play", label: t("settings.dataMasking.actions.testRules") });
  if (canManage.value) {
    actions.push({
      key: row.enabled ? "disable" : "enable",
      icon: row.enabled ? "carbon:pause" : "carbon:play-filled",
      label: row.enabled
        ? t("settings.dataMasking.actions.disable")
        : t("settings.dataMasking.actions.enable"),
    });
  }
  if (canDelete.value) {
    actions.push({ type: "divider" });
    actions.push({
      key: "delete",
      icon: "carbon:trash-can",
      label: t("settings.dataMasking.actions.delete"),
      danger: true,
    });
  }
  return actions;
}

function handleRowAction(key: string, row: MaskingPolicy) {
  if (key === "edit") openEditModal(row);
  if (key === "test") openTestPanel(row);
  if (key === "enable") handleToggle(row.id, true);
  if (key === "disable") handleToggle(row.id, false);
  if (key === "delete") handleDelete(row);
}

type MaskingColumn = DataTableColumns<MaskingPolicy>[number] & { subtitle?: string };

const tableColumns = computed<MaskingColumn[]>(() => [
  {
    title: t("settings.dataMasking.table.name"),
    subtitle: t("settings.dataMasking.table.nameSub"),
    key: "name",
    minWidth: 240,
    sorter: (a, b) => a.name.localeCompare(b.name),
    render: (row) =>
      h("div", {}, [
        h(
          NText,
          { strong: true, style: "display:block;font-size:14px" },
          { default: () => row.name },
        ),
        row.description
          ? h(
              NText,
              {
                depth: 3,
                style:
                  "display:block;font-size:12px;margin-top:2px;white-space:normal;word-break:break-word",
              },
              { default: () => row.description },
            )
          : null,
      ]),
  },
  {
    title: t("settings.dataMasking.table.status"),
    subtitle: t("settings.dataMasking.table.statusSub"),
    key: "enabled",
    width: 130,
    align: "center",
    sorter: (a, b) => Number(b.enabled) - Number(a.enabled),
    render: (row) =>
      h(
        NTag,
        {
          type: row.enabled ? "success" : "warning",
          size: "small",
          bordered: false,
        },
        {
          default: () =>
            row.enabled
              ? t("settings.dataMasking.status.active")
              : t("settings.dataMasking.status.disabled"),
        },
      ),
  },
  {
    title: t("settings.dataMasking.table.totalRules"),
    subtitle: t("settings.dataMasking.table.totalRulesSub"),
    key: "ruleCount",
    width: 130,
    align: "center",
    sorter: (a, b) => a.ruleCount - b.ruleCount,
  },
  {
    title: t("settings.dataMasking.table.activeRules"),
    subtitle: t("settings.dataMasking.table.activeRulesSub"),
    key: "activeRuleCount",
    width: 130,
    align: "center",
    sorter: (a, b) => a.activeRuleCount - b.activeRuleCount,
    render: (row) =>
      h(
        NTag,
        {
          type: row.activeRuleCount > 0 ? "info" : "default",
          size: "small",
          bordered: false,
        },
        { default: () => String(row.activeRuleCount) },
      ),
  },
  {
    title: t("settings.dataMasking.table.created"),
    subtitle: t("settings.dataMasking.table.createdSub"),
    key: "createdAt",
    width: 200,
    align: "center",
    sorter: (a, b) =>
      new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    render: (row) => timeCell(row.createdAt),
  },
  {
    title: t("settings.dataMasking.table.actions"),
    key: "actions",
    width: 90,
    align: "center",
    fixed: "right",
    render: (row) =>
      h(TfoTableActionMenu, {
        actions: getRowActions(row),
        onAction: (key: string) => handleRowAction(key, row),
      }),
  },
]);
</script>

<style scoped lang="scss" src="@/styles/sfc/views/settings/data-masking/index.scss"></style>
