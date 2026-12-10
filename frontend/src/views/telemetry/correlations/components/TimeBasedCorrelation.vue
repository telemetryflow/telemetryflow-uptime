<script setup lang="ts">
import { TfoCard, TfoIcon, TfoLoader } from "@/platform";
import { NPagination, NTag, NEmpty, NRadioGroup, NRadioButton } from "naive-ui";
import { TraceListItem } from "@/views/telemetry/traces/components";
import TraceLogDetailDrawer from "@/views/telemetry/traces/components/TraceLogDetailDrawer.vue";
import { formatDuration } from "@/utils/format";
import {
  CorrelationsOverviewCharts,
  CorrelationsSnapshotTable,
  CorrelationsLogsTable,
  CorrelationsExemplarsTable,
  useTimeBasedData,
} from "./time-based";

const {
  t,
  logsStore,
  tracesStore,
  exemplarsStore,
  expandedSignals,
  toggleSignal,
  totalEvents,
  eventsLoading,
  groupedTraces,
  correlatedViewMode,
  correlatedEventsBySnapshot,
  snapshotColumns,
  logColumns,
  exemplarColumns,
  snapshotPagination,
  traceExpandedGroups,
  toggleTraceGroup,
  tracesPage,
  tracesPageSize,
  paginatedTraceGroups,
  totalTraceErrors,
  handleTraceClick,
  logErrorCount,
  logWarnCount,
  selectedLog,
  showLogDrawer,
  requestRateOption,
  errorRateOption,
  latencyOption,
} = useTimeBasedData();
</script>

<template>
  <div class="time-based-correlation">
    <CorrelationsOverviewCharts
      :request-rate-option="requestRateOption"
      :error-rate-option="errorRateOption"
      :latency-option="latencyOption"
    />

    <TfoCard :title="t('telemetry.correlations.correlatedEvents')" size="small">
      <template #header-extra>
        <n-tag type="info" size="small" :bordered="true" style="margin-right: 10px">
          <span class="badge-count">{{ totalEvents }}</span>
          {{ t('telemetry.correlations.events') }}
        </n-tag>
        <NRadioGroup v-model:value="correlatedViewMode" size="small">
          <NRadioButton value="grouping">{{ t('telemetry.correlations.byGrouping') }}</NRadioButton>
          <NRadioButton value="snapshot">{{ t('telemetry.correlations.bySnapshot') }}</NRadioButton>
        </NRadioGroup>
      </template>

      <TfoLoader v-if="eventsLoading" :text="t('telemetry.correlations.loadingEvents')" />
      <NEmpty v-else-if="totalEvents === 0" :description="t('telemetry.correlations.noEventsInRange')" />
      <template v-else>
        <CorrelationsSnapshotTable
          v-if="correlatedViewMode === 'snapshot'"
          :columns="snapshotColumns"
          :data="correlatedEventsBySnapshot"
          :loading="eventsLoading"
          :pagination="snapshotPagination"
          @update:page="(p: number) => (snapshotPagination.page = p)"
          @update:page-size="(ps: number) => { snapshotPagination.pageSize = ps; snapshotPagination.page = 1; }"
        />

        <div v-else class="signal-groups">
          <!-- Traces Group -->
          <div class="signal-group">
            <div class="signal-group-header" @click="toggleSignal('traces')">
              <div class="signal-group-info">
                <TfoIcon :icon="expandedSignals.has('traces') ? 'chevron-down' : 'chevron-right'" class="group-toggle-icon" />
                <div class="signal-icon trace"><TfoIcon icon="flow" /></div>
                <span class="signal-label">{{ t('telemetry.correlations.traces') }}</span>
                <NTag size="tiny" type="primary" :bordered="false" class="group-count-badge">
                  {{ tracesStore.traces.length }} {{ t('telemetry.correlations.traces') }}
                  ({{ groupedTraces.length }} {{ t('telemetry.correlations.groups') }})
                </NTag>
              </div>
              <div class="signal-group-stats">
                <span v-if="totalTraceErrors > 0" class="stat-item errors">
                  <TfoIcon icon="warning-alt" /> {{ totalTraceErrors }}
                </span>
              </div>
            </div>
            <div v-if="expandedSignals.has('traces')" class="signal-group-content">
              <div class="traces-list">
                <div v-for="group in paginatedTraceGroups" :key="group.key" class="trace-group">
                  <div class="trace-group-header" @click="toggleTraceGroup(group.key)">
                    <div class="trace-group-info">
                      <TfoIcon :icon="traceExpandedGroups.has(group.key) ? 'chevron-down' : 'chevron-right'" class="group-toggle-icon" />
                      <span class="trace-service">{{ group.rootService }}</span>
                      <span class="trace-separator">::</span>
                      <span class="trace-operation">{{ group.rootOperation }}</span>
                      <NTag size="tiny" type="primary" :bordered="false" class="group-count-badge">×{{ group.count }}</NTag>
                    </div>
                    <div class="trace-group-stats">
                      <span v-if="group.totalErrors > 0" class="stat-item errors">
                        <TfoIcon icon="warning-alt" /> {{ group.totalErrors }}
                      </span>
                      <span class="stat-item duration">
                        <TfoIcon icon="time" /> {{ t('telemetry.correlations.avg') }} {{ formatDuration(group.avgDuration) }}
                      </span>
                    </div>
                  </div>
                  <div v-if="traceExpandedGroups.has(group.key)" class="trace-group-items">
                    <TraceListItem
                      v-for="trace in group.traces.slice(0, 20)"
                      :key="trace.traceId"
                      :trace="trace"
                      @click="handleTraceClick"
                    />
                    <div v-if="group.traces.length > 20" class="trace-group-more">
                      +{{ group.traces.length - 20 }} {{ t('telemetry.correlations.moreTraces') }}
                    </div>
                  </div>
                </div>
              </div>
              <NPagination
                v-if="groupedTraces.length > tracesPageSize"
                v-model:page="tracesPage"
                v-model:page-size="tracesPageSize"
                :item-count="groupedTraces.length"
                show-size-picker
                show-quick-jumper
                size="medium"
                class="signal-pagination"
              />
            </div>
          </div>

          <!-- Logs Group -->
          <div class="signal-group">
            <div class="signal-group-header" @click="toggleSignal('logs')">
              <div class="signal-group-info">
                <TfoIcon :icon="expandedSignals.has('logs') ? 'chevron-down' : 'chevron-right'" class="group-toggle-icon" />
                <div class="signal-icon log"><TfoIcon icon="document" /></div>
                <span class="signal-label">{{ t('telemetry.correlations.logs') }}</span>
                <NTag size="tiny" type="success" :bordered="false" class="group-count-badge">
                  {{ logsStore.logs.length }} {{ t('telemetry.correlations.logs') }}
                </NTag>
              </div>
              <div class="signal-group-stats">
                <span v-if="logErrorCount > 0" class="stat-item errors">
                  <TfoIcon icon="warning-alt" /> {{ logErrorCount }} {{ t('telemetry.correlations.errors') }}
                </span>
                <span v-if="logWarnCount > 0" class="stat-item warnings">
                  <TfoIcon icon="warning" /> {{ logWarnCount }} {{ t('telemetry.correlations.warnings') }}
                </span>
              </div>
            </div>
            <div v-if="expandedSignals.has('logs')" class="signal-group-content">
              <CorrelationsLogsTable
                :columns="logColumns"
                :data="logsStore.logs"
                :loading="eventsLoading"
              />
            </div>
          </div>

          <!-- Exemplars Group -->
          <div class="signal-group">
            <div class="signal-group-header" @click="toggleSignal('exemplars')">
              <div class="signal-group-info">
                <TfoIcon :icon="expandedSignals.has('exemplars') ? 'chevron-down' : 'chevron-right'" class="group-toggle-icon" />
                <div class="signal-icon exemplar"><TfoIcon icon="link" /></div>
                <span class="signal-label">{{ t('telemetry.correlations.exemplars') }}</span>
                <NTag size="tiny" type="warning" :bordered="false" class="group-count-badge">
                  {{ exemplarsStore.exemplars.length }} {{ t('telemetry.correlations.exemplars') }}
                </NTag>
              </div>
            </div>
            <div v-if="expandedSignals.has('exemplars')" class="signal-group-content">
              <CorrelationsExemplarsTable
                :columns="exemplarColumns"
                :data="exemplarsStore.exemplars"
                :loading="eventsLoading"
              />
            </div>
          </div>
        </div>
      </template>
    </TfoCard>

    <TraceLogDetailDrawer
      :show="showLogDrawer"
      :log="selectedLog"
      @update:show="(v: boolean) => { if (!v) { showLogDrawer = false; selectedLog = null; } }"
    />
  </div>
</template>
