<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useReportsState } from './useReportsState';
import ReportDetailPanel from './components/ReportDetail.vue';
import ReportPreview from './components/ReportPreview.vue';
import ReportsStatsBar from './components/ReportsStatsBar.vue';
import ReportsFilterBar from './components/ReportsFilterBar.vue';
import ReportsOverviewSection from './components/ReportsOverviewSection.vue';
import ReportsDefinitionsTab from './components/ReportsDefinitionsTab.vue';
import ReportsExecutionsTab from './components/ReportsExecutionsTab.vue';
import ReportsSchedulesTab from './components/ReportsSchedulesTab.vue';
import ReportsFormModal from './components/ReportsFormModal.vue';

const { t } = useI18n();
const r = useReportsState();
const { detailId, activeTab, openCreateModal, previewRef } = r;
</script>

<template>
  <ReportDetailPanel v-if="detailId" />

  <div
    v-else
    class="page"
  >
    <!-- 1. Page Header -->
    <TfoPageHeader
      :title="t('reports.title')"
      :subtitle="t('reports.subtitle')"
      icon="carbon:report"
    >
      <template #actions>
        <TfoButton
          variant="primary"
          size="sm"
          @click="openCreateModal"
        >
          <TfoIcon
            icon="carbon:add"
            :size="14"
          />
          {{ t('reports.actions.createReport') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <!-- 2. Stat Panel Row (mandatory first content block) -->
    <ReportsStatsBar />

    <!-- 3. Filter (after stat panel, before tabs) -->
    <ReportsFilterBar
      :filtered-count="r.filteredDefinitions.value.length"
      :total-count="r.reportsStore.definitions.length"
      @apply="r.applyFilters"
      @refresh="r.resetFilters"
    />

    <!-- 4. Tab Rails — Overview is the leftmost tab -->
    <n-tabs
      v-model:value="activeTab"
      type="segment"
      animated
      class="main-tabs"
    >
      <n-tab-pane
        name="overview"
        :tab="t('reports.tabs.overview')"
      >
        <ReportsOverviewSection />
      </n-tab-pane>
      <n-tab-pane
        name="definitions"
        :tab="t('reports.tabs.definitions')"
      >
        <ReportsDefinitionsTab />
      </n-tab-pane>
      <n-tab-pane
        name="executions"
        :tab="t('reports.tabs.executions')"
      >
        <ReportsExecutionsTab />
      </n-tab-pane>
      <n-tab-pane
        name="schedules"
        :tab="t('reports.tabs.schedules')"
      >
        <ReportsSchedulesTab />
      </n-tab-pane>
      <n-tab-pane
        name="preview"
        :tab="t('reports.tabs.preview')"
      >
        <ReportPreview ref="previewRef" />
      </n-tab-pane>
    </n-tabs>

    <ReportsFormModal />
  </div>
</template>
