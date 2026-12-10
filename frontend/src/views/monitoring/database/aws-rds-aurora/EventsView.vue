<script setup lang="ts">
import { TfoPageHeader, TfoSelect, TfoStatCard, timeCell } from '@/platform';
import { computed, onMounted, ref, h } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { NCard, NSpin, NEmpty, NTag, NSpace } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import { useDbAwsRdsAuroraStore } from '@/store/db-monitoring-aws-rds-aurora';

const route = useRoute();
const { t } = useI18n();
const store = useDbAwsRdsAuroraStore();

const severityFilter = ref<string | null>(null);

const severityOptions = computed(() => [
  { label: t('monitoring.database.shared.all'), value: 'all' },
  { label: t('monitoring.database.awsRdsAurora.events.severityInfo'), value: 'info' },
  { label: t('monitoring.database.awsRdsAurora.events.severityWarning'), value: 'warning' },
  { label: t('monitoring.database.awsRdsAurora.events.severityError'), value: 'error' },
]);

onMounted(async () => {
  const id = route.params.id as string;
  if (id) await store.fetchEvents(id);
});

const loading = computed(() => store.loadingEvents);

const columns = computed<DataTableColumns>(() => [
  { title: t('monitoring.database.awsRdsAurora.events.colTimestamp'), subtitle: t('monitoring.database.awsRdsAurora.events.colTimestampSub'), key: 'timestamp', width: 200, render: (row: any) => timeCell(row.timestamp) },
  { title: t('monitoring.database.shared.cluster'), subtitle: t('monitoring.database.awsRdsAurora.events.colClusterSub'), key: 'clusterIdentifier', width: 200 },
  { title: t('monitoring.database.shared.type'), subtitle: t('monitoring.database.awsRdsAurora.events.colTypeSub'), key: 'eventType', width: 140, render: (row: any) => h(NTag, { size: 'small' }, { default: () => row.eventType }) },
  { title: t('monitoring.database.awsRdsAurora.events.colDetails'), subtitle: t('monitoring.database.awsRdsAurora.events.colDetailsSub'), key: 'eventData', ellipsis: { tooltip: true } },
  {
    title: t('monitoring.database.awsRdsAurora.events.colSeverity'),
    subtitle: t('monitoring.database.awsRdsAurora.events.colSeveritySub'),
    key: 'severity',
    width: 120,
    render: (row: any) => h(NTag, {
      size: 'small',
      type: row.severity === 'warning' ? 'warning' : row.severity === 'error' ? 'error' : 'info',
    }, { default: () => row.severity }),
  },
]);

const allEvents = computed(() => store.events?.events ?? []);
const infoCount = computed(() => allEvents.value.filter((e: any) => e.severity === 'info').length);
const warningCount = computed(() => allEvents.value.filter((e: any) => e.severity === 'warning').length);
const errorCount = computed(() => allEvents.value.filter((e: any) => e.severity === 'error').length);

const filteredEvents = computed(() => {
  const events = allEvents.value;
  if (!severityFilter.value || severityFilter.value === 'all') return events;
  return events.filter((e: any) => e.severity === severityFilter.value);
});
</script>

<template>
  <div class="p-6 table-content">
    <TfoPageHeader
      :title="t('monitoring.database.awsRdsAurora.eventsPage.title')"
      :subtitle="t('monitoring.database.awsRdsAurora.eventsPage.subtitle')"
      icon="carbon:events"
    />

    <div class="grid grid--stats mb-4">
      <TfoStatCard
        :label="t('monitoring.database.awsRdsAurora.events.totalEvents')"
        :value="allEvents.length ?? 0"
        icon="carbon:event"
        accent="primary"
      />
      <TfoStatCard
        :label="t('monitoring.database.awsRdsAurora.events.severityInfo')"
        :value="infoCount ?? 0"
        icon="carbon:information"
        accent="info"
      />
      <TfoStatCard
        :label="t('monitoring.database.awsRdsAurora.events.severityWarning')"
        :value="warningCount ?? 0"
        icon="carbon:warning-alt"
        accent="warning"
      />
      <TfoStatCard
        :label="t('monitoring.database.awsRdsAurora.events.severityError')"
        :value="errorCount ?? 0"
        icon="carbon:warning"
        accent="error"
      />
    </div>

    <NSpin :show="loading">
      <TfoCard :title="t('monitoring.database.awsRdsAurora.events.clusterEvents')">
        <template #actions>
          <NSpace>
            <TfoSelect
              v-model:value="severityFilter"
              :options="severityOptions"
              :placeholder="t('monitoring.database.awsRdsAurora.events.filterSeverity')"
              clearable
              style="width: 150px"
            />
          </NSpace>
        </template>
        <TfoDataTable
      show-count
      :count-label="t('monitoring.database.shared.records')"
      exportable
      :export-filename="'aws-rds-aurora-events-view'"
          v-if="filteredEvents.length"
          :scroll-x="880"
          :columns="columns"
          :data="filteredEvents"
        />
        <NEmpty
          v-else
          :description="t('monitoring.database.awsRdsAurora.events.noEventsFound')"
        />
      </TfoCard>
    </NSpin>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/aws-rds-aurora/EventsView.scss"></style>

