<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import {
  DraggableGrid,
  WidgetPropertiesPanel,
  DashboardPropertiesPanel,
  AddWidgetModal,
  DashboardWidget,
  ImportDashboardModal,
} from "@/components/dashboards";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoTextInput from "@/platform/components/inputs/TfoTextInput.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { useDashboardStore } from "@/store";
import { downloadDashboardJson } from "@/utils/dashboard-io";
import type { Widget, Dashboard } from "@/types";

const { t } = useI18n();
const router = useRouter();
const dashboardStore = useDashboardStore();

const showWidgetModal = ref(false);
const showWidgetProps = ref(false);
const showDashboardProps = ref(false);
const showImportModal = ref(false);
const selectedWidgetForEdit = ref<Widget | null>(null);

const dashboard = computed(() => dashboardStore.currentDashboard);

onMounted(() => {
  if (!dashboard.value) {
    const newDashboard = dashboardStore.createDashboard(
      t("dashboards.defaultTitle"),
    );
    dashboardStore.selectDashboard(newDashboard.id);
    dashboardStore.setEditMode(true);
  }
});

function goBack() {
  dashboardStore.setEditMode(false);
  if (dashboard.value) {
    router.push(`/dashboards/${dashboard.value.id}`);
  } else {
    router.push("/dashboards");
  }
}

function saveDashboard() {
  dashboardStore.setEditMode(false);
  if (dashboard.value) {
    router.push(`/dashboards/${dashboard.value.id}`);
  }
}

function openAddWidget() {
  showWidgetModal.value = true;
}

function handleAddWidget(widget: Omit<Widget, "id">) {
  dashboardStore.addWidget(widget);
}

function removeWidget(widgetId: string) {
  dashboardStore.removeWidget(widgetId);
}

function handleSelectWidget(widget: Widget) {
  selectedWidgetForEdit.value = widget;
  showWidgetProps.value = true;
}

function handleUpdateWidget(updatedWidget: Widget) {
  dashboardStore.updateWidget(updatedWidget.id, updatedWidget);
  selectedWidgetForEdit.value = null;
}

function handleUpdateWidgets(widgets: Widget[]) {
  if (dashboard.value) {
    dashboardStore.updateDashboard(dashboard.value.id, { widgets });
  }
}

function handleUpdateDashboard(updates: Partial<Dashboard>) {
  if (dashboard.value) {
    dashboardStore.updateDashboard(dashboard.value.id, updates);
  }
}

function openDashboardSettings() {
  showDashboardProps.value = true;
}

function exportDashboard() {
  if (dashboard.value) {
    downloadDashboardJson(dashboard.value);
  }
}

function handleImportDashboard(
  payload: Omit<Dashboard, "id" | "createdAt" | "updatedAt">,
) {
  const imported = dashboardStore.importDashboard(payload);
  dashboardStore.selectDashboard(imported.id);
  dashboardStore.setEditMode(true);
}
</script>

<template>
  <div class="dashboard-builder-page">
    <!-- Elegant edit toolbar: eyebrow + inline-editable title + status on the
         left; grouped secondary actions, a divider, then the primary Save. -->
    <header class="builder-toolbar">
      <div class="builder-toolbar__left">
        <TfoButton
          variant="ghost"
          icon-only
          class="builder-toolbar__back"
          :aria-label="t('dashboards.actions.goBack')"
          @click="goBack"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:arrow-left" />
          </template>
        </TfoButton>
        <div
          v-if="dashboard"
          class="builder-toolbar__titles"
        >
          <span class="builder-toolbar__eyebrow">
            <TfoIcon
              icon="carbon:dashboard"
              :size="12"
            />
            {{ t("dashboards.builder.eyebrow") }}
          </span>
          <div class="builder-toolbar__title-field">
            <TfoIcon
              icon="carbon:edit"
              :size="14"
              class="builder-toolbar__title-icon"
            />
            <TfoTextInput
              class="builder-title-input"
              :value="dashboard.title"
              :placeholder="t('dashboards.builder.titlePlaceholder')"
              @update:value="
                (val: string) =>
                  dashboardStore.updateDashboard(dashboard!.id, { title: val })
              "
            />
          </div>
        </div>
        <span
          v-if="dashboard"
          class="builder-toolbar__status"
        >
          <span class="builder-toolbar__status-dot" />
          {{ t("dashboards.builder.editingBadge") }}
        </span>
      </div>
      <div class="builder-toolbar__actions">
        <div class="builder-toolbar__group">
          <TfoButton
            variant="secondary"
            @click="openDashboardSettings"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:settings" />
            </template>
            {{ t("dashboards.builder.settings") }}
          </TfoButton>
          <TfoButton
            variant="secondary"
            :disabled="!dashboard"
            @click="exportDashboard"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:export" />
            </template>
            {{ t("dashboards.io.export") }}
          </TfoButton>
          <TfoButton
            variant="secondary"
            @click="showImportModal = true"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:document-import" />
            </template>
            {{ t("dashboards.io.import") }}
          </TfoButton>
          <TfoButton
            variant="info"
            @click="openAddWidget"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:add" />
            </template>
            {{ t("dashboards.actions.addWidget") }}
          </TfoButton>
        </div>
        <span class="builder-toolbar__vsep" />
        <TfoButton
          variant="primary"
          @click="saveDashboard"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:save" />
          </template>
          {{ t("dashboards.builder.save") }}
        </TfoButton>
      </div>
    </header>

    <!-- Builder Canvas -->
    <div class="builder-canvas">
      <div
        v-if="!dashboard || dashboard.widgets.length === 0"
        class="empty-canvas"
      >
        <TfoIcon
          icon="carbon:grid"
          class="empty-icon"
        />
        <h3>{{ t("dashboards.builder.startTitle") }}</h3>
        <p>{{ t("dashboards.builder.startBody") }}</p>
        <TfoButton
          variant="primary"
          @click="openAddWidget"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:add" />
          </template>
          {{ t("dashboards.actions.addWidget") }}
        </TfoButton>
      </div>

      <!-- Draggable Grid -->
      <DraggableGrid
        v-else
        :widgets="dashboard.widgets"
        :edit-mode="true"
        @update:widgets="handleUpdateWidgets"
        @select-widget="handleSelectWidget"
        @remove-widget="removeWidget"
      >
        <template #default="{ widget }">
          <DashboardWidget
            :widget="widget"
            :editable="true"
            chart-height="150px"
          />
        </template>
      </DraggableGrid>
    </div>

    <!-- Widget Properties Panel -->
    <WidgetPropertiesPanel
      v-model:show="showWidgetProps"
      :widget="selectedWidgetForEdit"
      @update:widget="handleUpdateWidget"
      @close="selectedWidgetForEdit = null"
    />

    <!-- Dashboard Properties Panel -->
    <DashboardPropertiesPanel
      v-model:show="showDashboardProps"
      :dashboard="dashboard"
      @update:dashboard="handleUpdateDashboard"
    />

    <!-- Add Widget Modal -->
    <AddWidgetModal
      v-model:show="showWidgetModal"
      @add="handleAddWidget"
    />

    <!-- Import Dashboard Modal -->
    <ImportDashboardModal
      v-model:show="showImportModal"
      @import="handleImportDashboard"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/dashboards/builder.scss"></style>
