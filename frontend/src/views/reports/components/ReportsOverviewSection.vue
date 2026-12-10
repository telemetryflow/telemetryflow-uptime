<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue';
import type { TopListItem } from '@/platform/components/data/TfoTopListCard.vue';
import { useReports } from '../useReportsState';

const { t } = useI18n();
const collapsed = ref(false);
const {
  overviewBanner,
  executionsChartOption,
  mostRunItems,
  healthDonutSegments,
  handlePreviewByName,
} = useReports();

function onMostRunClick(item: TopListItem): void {
  handlePreviewByName(item.label);
}
</script>

<template>
  <section class="reports-overview">
    <TfoSeverityBanner
      :severity="overviewBanner.severity"
      :title="overviewBanner.title"
      :description="overviewBanner.description"
      :count="overviewBanner.count"
    />

    <TfoSectionCard
      v-model:collapsed="collapsed"
      :title="t('reports.overview.sectionTitle')"
      icon="carbon:chart-bar"
    >
      <!-- Row 1: Executions Over Time — FULL WIDTH -->
      <TfoChartPanel
        :title="t('reports.overview.executionsOverTime.title')"
        icon="carbon:chart-bar"
        :subtitle="t('reports.overview.executionsOverTime.subtitle')"
        widget-id="RPT10001"
        signal="reporting"
        :description="t('reports.overview.executionsOverTime.description')"
        :option="executionsChartOption"
        show-query-bar
        :query-collapsed="true"
      />

      <!-- Row 2: Execution Outcomes + Most Run Reports — 2 columns -->
      <div class="grid grid--2">
        <TfoHealthDonut
          :title="t('reports.overview.outcomes.title')"
          icon="carbon:meter"
          :segments="healthDonutSegments"
          :total-label="t('reports.overview.outcomes.totalLabel')"
        />

        <TfoTopListCard
          :title="t('reports.overview.mostRun.title')"
          icon="carbon:list-numbered"
          :items="mostRunItems"
          :empty-text="t('reports.overview.mostRun.empty')"
          @item-click="onMostRunClick"
        />
      </div>
    </TfoSectionCard>
  </section>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/reports/ReportsOverviewSection.scss"></style>
