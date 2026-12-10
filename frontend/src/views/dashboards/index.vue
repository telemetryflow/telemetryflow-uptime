<script setup lang="ts">
import { h } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import {
  NButton,
  NTag,
  NButtonGroup,
  type DataTableColumns,
} from "naive-ui";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoTableTitleCell from "@/platform/components/tables/TfoTableTitleCell.vue";
import TfoTableActionMenu from "@/platform/components/tables/TfoTableActionMenu.vue";
import TfoTableActions from "@/platform/components/tables/TfoTableActions.vue";
import TfoDataGridCard, {
  type GridCardAction,
} from "@/platform/components/data/TfoDataGridCard.vue";
import { TagBadge } from "@/components/common";
import { useDashboardStore } from "@/store";
import { formatTime } from "@/utils/format";
import { exportToCSV, exportToJSON } from "@/utils";
import type { Dashboard } from "@/types";

const { t } = useI18n();
const router = useRouter();
const dashboardStore = useDashboardStore();

const showCreateModal = ref(false);
const newDashboardTitle = ref("");
const newDashboardDescription = ref("");

// Vertical-tab form (standard TFO modal layout)
const createActiveTab = ref("general");
const createFormTabs = computed(() => [
  { key: "general", label: t("dashboards.form.tabs.general"), icon: "carbon:settings" },
]);
const createTabDescriptions = computed<Record<string, string>>(() => ({
  general: t("dashboards.form.tabDesc.general"),
}));
const viewMode = ref<"grid" | "table">("grid");
const searchQuery = ref("");

const sortedDashboards = computed(() => dashboardStore.sortedDashboards);

// ── Summary stats (stat panel) ──
const totalDashboards = computed(() => sortedDashboards.value.length);
const totalWidgets = computed(() =>
  sortedDashboards.value.reduce((sum, d) => sum + d.widgets.length, 0),
);
const avgWidgetsPerDashboard = computed(() =>
  totalDashboards.value
    ? Math.round(totalWidgets.value / totalDashboards.value)
    : 0,
);

// Deterministic mini-sparkline bar heights (8 bars, 28–98%) derived from the
// dashboard id, so each card shows a stable, distinct pattern without RNG.
function sparkBars(seed: string): number[] {
  const bars: number[] = [];
  let acc = 7;
  for (let i = 0; i < 8; i++) {
    acc = (acc * 33 + seed.charCodeAt(i % seed.length) + i * 13) % 71;
    bars.push(28 + acc);
  }
  return bars;
}

// Filtered dashboards based on search query
const filteredDashboards = computed(() => {
  if (!searchQuery.value.trim()) {
    return sortedDashboards.value;
  }

  const query = searchQuery.value.toLowerCase();
  return sortedDashboards.value.filter((dashboard) => {
    return (
      dashboard.title.toLowerCase().includes(query) ||
      dashboard.description?.toLowerCase().includes(query) ||
      dashboard.tags.some((tag) => tag.toLowerCase().includes(query))
    );
  });
});

// Datatable columns
const columns = computed<DataTableColumns<Dashboard>>(() => [
  {
    title: t("dashboards.table.name"),
    key: "title",
    minWidth: 300,
    sorter: "default",
    defaultSortOrder: "ascend",
    render: (row) =>
      h(TfoTableTitleCell, {
        title: row.title,
        subtitle: row.description || "",
        onClick: () => viewDashboard(row.id),
        style: "cursor: pointer",
      }),
  },
  {
    title: t("dashboards.table.widgets"),
    key: "widgets",
    width: 120,
    align: "center" as const,
    sorter: (a, b) => a.widgets.length - b.widgets.length,
    render: (row) =>
      h(
        NTag,
        { type: "info", size: "small", bordered: false },
        { default: () => row.widgets.length },
      ),
  },
  {
    title: t("dashboards.table.tags"),
    key: "tags",
    minWidth: 280,
    render: (row) =>
      h(
        "div",
        { class: "tags-cell" },
        row.tags.map((tag) => h(TagBadge, { label: tag, key: tag })),
      ),
  },
  {
    title: t("dashboards.table.updated"),
    key: "updatedAt",
    width: 200,
    sorter: (a, b) => a.updatedAt - b.updatedAt,
    render: (row) =>
      h("div", { style: { fontSize: "13px" } }, formatTime(row.updatedAt)),
  },
  {
    title: t("dashboards.table.action"),
    key: "actions",
    width: 100,
    fixed: "right" as const,
    align: "center" as const,
    render: (row) =>
      h(TfoTableActionMenu, {
        actions: [
          {
            key: "view",
            label: t("dashboards.actions.view"),
            icon: "carbon:magnify",
          },
          {
            key: "edit",
            label: t("dashboards.actions.edit"),
            icon: "carbon:edit",
          },
          {
            key: "duplicate",
            label: t("dashboards.actions.duplicate"),
            icon: "carbon:copy",
          },
          { type: "divider" },
          {
            key: "delete",
            label: t("dashboards.actions.delete"),
            icon: "carbon:trash-can",
            danger: true,
          },
        ],
        onAction: (key: string) => handleTableAction(key, row.id),
      }),
  },
]);

// Grid-card action menu (shared shape with the table action menu).
const cardActions = computed<GridCardAction[]>(() => [
  { key: "edit", label: t("dashboards.actions.edit"), icon: "carbon:edit" },
  {
    key: "duplicate",
    label: t("dashboards.actions.duplicate"),
    icon: "carbon:copy",
  },
  {
    key: "delete",
    label: t("dashboards.actions.delete"),
    icon: "carbon:trash-can",
    danger: true,
  },
]);

function cardFooterInfo(dashboard: Dashboard) {
  return [
    {
      icon: "carbon:grid",
      text: t("dashboards.card.widgetCount", { n: dashboard.widgets.length }),
    },
    {
      text: t("dashboards.card.updated", {
        time: formatTime(dashboard.updatedAt),
      }),
    },
  ];
}

function handleTableAction(action: string, dashboardId: string) {
  switch (action) {
    case "view":
      viewDashboard(dashboardId);
      break;
    case "edit":
      editDashboard(dashboardId);
      break;
    case "duplicate":
      duplicateDashboard(dashboardId);
      break;
    case "delete":
      deleteDashboard(dashboardId);
      break;
  }
}

function createDashboard() {
  if (!newDashboardTitle.value.trim()) return;

  const dashboard = dashboardStore.createDashboard(
    newDashboardTitle.value.trim(),
    newDashboardDescription.value.trim() || undefined,
  );

  showCreateModal.value = false;
  newDashboardTitle.value = "";
  newDashboardDescription.value = "";

  router.push(`/dashboards/${dashboard.id}`);
}

function viewDashboard(id: string) {
  router.push(`/dashboards/${id}`);
}

function editDashboard(id: string) {
  dashboardStore.selectDashboard(id);
  dashboardStore.setEditMode(true);
  router.push(`/dashboards/${id}`);
}

function duplicateDashboard(id: string) {
  const copy = dashboardStore.duplicateDashboard(id);
  if (copy) {
    router.push(`/dashboards/${copy.id}`);
  }
}

function deleteDashboard(id: string) {
  dashboardStore.deleteDashboard(id);
}

// Export functions
function handleExportCSV() {
  const data = filteredDashboards.value.map((dashboard) => ({
    Name: dashboard.title,
    Description: dashboard.description || "",
    Widgets: dashboard.widgets.length,
    Tags: dashboard.tags.join(", "),
    Updated: formatTime(dashboard.updatedAt),
  }));

  exportToCSV(data, "dashboards");
}

function handleExportJSON() {
  exportToJSON(filteredDashboards.value, "dashboards");
}
</script>

<template>
  <div class="dashboards-page">
    <!-- Header -->
    <TfoPageHeader
      :title="t('page.dashboards.title')"
      :subtitle="t('page.dashboards.subtitle')"
    >
      <template #actions>
        <div class="header-actions">
          <n-button-group v-if="sortedDashboards.length > 0">
          <n-button
            :type="viewMode === 'grid' ? 'primary' : 'default'"
            @click="viewMode = 'grid'"
          >
            <template #icon>
              <TfoIcon icon="carbon:grid" />
            </template>
            {{ t("dashboards.view.grid") }}
          </n-button>
          <n-button
            :type="viewMode === 'table' ? 'primary' : 'default'"
            @click="viewMode = 'table'"
          >
            <template #icon>
              <TfoIcon icon="carbon:table" />
            </template>
            {{ t("dashboards.view.table") }}
          </n-button>
        </n-button-group>
        <n-button
          type="primary"
          @click="showCreateModal = true"
        >
          <template #icon>
            <TfoIcon icon="carbon:add" />
          </template>
          {{ t("dashboards.actions.new") }}
        </n-button>
        </div>
      </template>
    </TfoPageHeader>

    <!-- Summary stat panel (1 row · 3 items) — before the search filter -->
    <div
      v-if="sortedDashboards.length > 0"
      class="dashboards-stats"
    >
      <TfoStatCard
        :label="t('dashboards.stats.dashboards')"
        :value="totalDashboards"
        icon="carbon:dashboard"
        accent="primary"
      />
      <TfoStatCard
        :label="t('dashboards.stats.widgetsTotal')"
        :value="totalWidgets"
        icon="carbon:apps"
        accent="info"
      />
      <TfoStatCard
        :label="t('dashboards.stats.avgWidgets')"
        :value="avgWidgetsPerDashboard"
        icon="carbon:chart-histogram"
        accent="success"
      />
    </div>

    <!-- Empty State -->
    <TfoEmptyState
      v-if="sortedDashboards.length === 0"
      icon="carbon:dashboard"
      :title="t('dashboards.empty.title')"
      :body="t('dashboards.empty.body')"
    >
      <template #actions>
        <n-button
          type="primary"
          @click="showCreateModal = true"
        >
          <template #icon>
            <TfoIcon icon="carbon:add" />
          </template>
          {{ t("dashboards.actions.create") }}
        </n-button>
      </template>
    </TfoEmptyState>

    <!-- Table View — TfoDataTable is a self-contained card (full width) -->
    <TfoDataTable
      v-else-if="viewMode === 'table'"
      :title="t('dashboards.table.listTitle')"
      icon="carbon:dashboard"
      :columns="columns"
      :data="sortedDashboards"
      :row-key="(row: Dashboard) => row.id"
      :scroll-x="1000"
      :pagination="{
        pageSize: 20,
        showSizePicker: true,
        pageSizes: [10, 20, 50, 100, 200, 500, 1000, 10000],
      }"
      searchable
      :search-placeholder="t('dashboards.searchPlaceholder')"
      :search-columns="['title', 'description']"
      show-count
      :count-label="t('dashboards.countLabel')"
    >
      <template #actions>
        <n-button-group size="small">
          <n-button @click="handleExportCSV">
            <template #icon>
              <TfoIcon icon="carbon:download" />
            </template>
            CSV
          </n-button>
          <n-button @click="handleExportJSON">
            <template #icon>
              <TfoIcon icon="carbon:json-reference" />
            </template>
            JSON
          </n-button>
        </n-button-group>
      </template>
    </TfoDataTable>

    <!-- Grid View -->
    <div
      v-else
      class="grid-view-container"
    >
      <!-- Grid Search -->
      <div
        v-if="sortedDashboards.length > 0"
        class="grid-toolbar"
      >
        <n-input
          v-model:value="searchQuery"
          :placeholder="t('dashboards.searchPlaceholder')"
          clearable
          class="search-input"
        >
          <template #prefix>
            <TfoIcon icon="carbon:search" />
          </template>
        </n-input>
      </div>

      <div class="dashboards-grid">
        <TfoDataGridCard
          v-for="dashboard in filteredDashboards"
          :key="dashboard.id"
          icon="carbon:dashboard"
          :title="dashboard.title"
          :actions="cardActions"
          :sparkline="sparkBars(dashboard.id)"
          :description="dashboard.description || ''"
          :tags="dashboard.tags"
          :footer-info="cardFooterInfo(dashboard)"
          :row="dashboard"
          @card-click="viewDashboard(dashboard.id)"
          @action="(key) => handleTableAction(key, dashboard.id)"
        />

        <!-- New Dashboard Card -->
        <div
          class="dashboard-card new-card"
          @click="showCreateModal = true"
        >
          <div class="new-card-content">
            <TfoIcon
              icon="carbon:add-large"
              class="add-icon"
            />
            <span>{{ t("dashboards.actions.createNew") }}</span>
          </div>
        </div>
      </div>
    </div>

    <!-- Create Modal -->
    <n-modal
      v-model:show="showCreateModal"
      preset="card"
      :title="t('dashboards.actions.create')"
      :style="{ maxWidth: '860px', width: '95vw' }"
    >
      <n-form label-placement="top">
        <TfoVerticalTabs
          v-model="createActiveTab"
          :tabs="createFormTabs"
          :descriptions="createTabDescriptions"
          boxed
        >
          <template #general>
            <n-form-item
              :label="t('dashboards.form.title')"
              required
            >
              <n-input
                v-model:value="newDashboardTitle"
                :placeholder="t('dashboards.form.titlePlaceholder')"
              />
            </n-form-item>
            <n-form-item :label="t('dashboards.form.description')">
              <n-input
                v-model:value="newDashboardDescription"
                type="textarea"
                :placeholder="t('dashboards.form.descriptionPlaceholder')"
                :rows="3"
              />
            </n-form-item>
          </template>
        </TfoVerticalTabs>
      </n-form>
      <template #footer>
        <div class="tfo-modal-footer">
          <n-button
            type="primary"
            ghost
            @click="showCreateModal = false"
          >
            {{ t("common.cancel") }}
          </n-button>
          <n-button
            type="primary"
            :disabled="!newDashboardTitle.trim()"
            @click="createDashboard"
          >
            {{ t("dashboards.actions.create") }}
          </n-button>
        </div>
      </template>
    </n-modal>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/dashboards/index.scss"></style>
