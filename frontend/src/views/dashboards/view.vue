<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { LoadingSpinner } from "@/components/common";
import { DashboardWidget } from "@/components/dashboards";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import { useDashboardStore } from "@/store";
import { CHART_WIDGET_TYPES } from "@/utils/dashboard-widget";
import { formatTime } from "@/utils/format";
import type { Widget } from "@/types";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const dashboardStore = useDashboardStore();

const dashboardId = computed(() => route.params.id as string);
const dashboard = computed(() => dashboardStore.currentDashboard);

const widgetsCollapsed = ref(false);

// ── Stat panel row (rule 0 — real data, exactly 4 cards) ──
const totalWidgets = computed(() => dashboard.value?.widgets.length ?? 0);
const chartWidgets = computed(
  () =>
    dashboard.value?.widgets.filter((w) => CHART_WIDGET_TYPES.has(w.type))
      .length ?? 0,
);
const otherWidgets = computed(() => totalWidgets.value - chartWidgets.value);
const lastUpdated = computed(() =>
  dashboard.value ? formatTime(dashboard.value.updatedAt) : "—",
);

onMounted(() => {
  dashboardStore.selectDashboard(dashboardId.value);
});

watch(dashboardId, (newId) => {
  dashboardStore.selectDashboard(newId);
});

function goBack() {
  router.push("/dashboards");
}

function editDashboard() {
  dashboardStore.setEditMode(true);
  router.push("/dashboards/builder");
}

function getWidgetStyle(widget: Widget) {
  return {
    gridColumn: `span ${widget.position.w}`,
    gridRow: `span ${widget.position.h}`,
  };
}
</script>

<template>
  <div class="page">
    <!-- Header -->
    <TfoPageHeader
      :title="dashboard?.title ?? ''"
      :subtitle="dashboard?.description"
    >
      <template #prepend>
        <n-button
          quaternary
          @click="goBack"
        >
          <template #icon>
            <TfoIcon icon="carbon:arrow-left" />
          </template>
        </n-button>
      </template>
      <template #actions>
        <n-button @click="editDashboard">
          <template #icon>
            <TfoIcon icon="carbon:edit" />
          </template>
          {{ t("dashboards.actions.edit") }}
        </n-button>
      </template>
    </TfoPageHeader>

    <LoadingSpinner
      v-if="dashboardStore.loading"
      :text="t('dashboards.detail.loading')"
    />
    <TfoEmptyState
      v-else-if="!dashboard"
      icon="carbon:dashboard"
      :title="t('dashboards.detail.notFound')"
    >
      <template #actions>
        <n-button @click="goBack">
          {{ t("dashboards.actions.goBack") }}
        </n-button>
      </template>
    </TfoEmptyState>

    <template v-else>
      <!-- Stat panel row (rule 0 — mandatory, first block, real data) -->
      <div class="grid grid--stats">
        <TfoStatCard
          :label="t('dashboards.detail.stats.totalWidgets')"
          :value="totalWidgets"
          icon="carbon:apps"
          accent="primary"
        />
        <TfoStatCard
          :label="t('dashboards.detail.stats.chartWidgets')"
          :value="chartWidgets"
          icon="carbon:chart-line"
          accent="info"
        />
        <TfoStatCard
          :label="t('dashboards.detail.stats.otherWidgets')"
          :value="otherWidgets"
          icon="carbon:dashboard"
          accent="success"
        />
        <TfoStatCard
          :label="t('dashboards.detail.stats.lastUpdated')"
          :value="lastUpdated"
          icon="carbon:time"
          accent="warning"
        />
      </div>

      <!-- Empty Dashboard -->
      <TfoEmptyState
        v-if="dashboard.widgets.length === 0"
        icon="carbon:grid"
        :title="t('dashboards.detail.emptyTitle')"
        :body="t('dashboards.detail.emptyBody')"
      >
        <template #actions>
          <n-button
            type="primary"
            @click="editDashboard"
          >
            <template #icon>
              <TfoIcon icon="carbon:add" />
            </template>
            {{ t("dashboards.actions.addWidgets") }}
          </n-button>
        </template>
      </TfoEmptyState>

      <!-- Widgets Grid — wrapped in a single TfoSectionCard (rule 4 grouping) -->
      <TfoSectionCard
        v-else
        :title="t('dashboards.detail.widgetsSection')"
        icon="carbon:apps"
        accent="primary"
        v-model:collapsed="widgetsCollapsed"
      >
        <div class="widgets-grid">
          <div
            v-for="widget in dashboard.widgets"
            :key="widget.id"
            class="widget-container"
            :style="getWidgetStyle(widget)"
          >
            <DashboardWidget
              :widget="widget"
              :editable="dashboardStore.editMode"
              chart-height="200px"
            />
          </div>
        </div>
      </TfoSectionCard>
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/dashboards/view.scss"></style>
