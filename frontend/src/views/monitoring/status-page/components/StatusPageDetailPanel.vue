<script setup lang="ts">
/**
 * Status Page Detail Panel - Drawer View
 * TASK-10: Detailed status page information panel
 * Thin orchestrator — data lives in useStatusPageDetail, sections in status-page-details/*.
 */

import { computed, toRef, watch } from "vue";
import { useI18n } from "vue-i18n";

const { t } = useI18n();
import type { StatusPage } from "@/types/statuspage";
import { TfoButton } from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import {
  useStatusPageDetail,
  StatusPageStatusBanner,
  StatusPageBasicInfo,
  StatusPageMonitors,
  StatusPageTrend,
  StatusPageUptimeStats,
  StatusPageLogs,
  StatusPageDisplaySettings,
  StatusPageBranding,
  StatusPageActions,
  StatusPageSubscribers,
  StatusPageIncidents,
  StatusPageRawJson,
} from "./status-page-details";

const props = defineProps<{
  show: boolean;
  statusPage: StatusPage | null;
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
  edit: [statusPage: StatusPage];
  delete: [statusPage: StatusPage];
  "manage-incidents": [statusPage: StatusPage];
  "manage-monitors": [statusPage: StatusPage];
}>();

const layoutStore = useLayoutStore();
watch(() => props.show, (v) => layoutStore.toggleDetailPanel(v), { immediate: true });
watch(() => layoutStore.detailPanelOpen, (v) => { if (!v) emit("update:show", false); });

const statusPageRef = toRef(props, "statusPage");

const {
  selectedBarRange,
  timeRangeOptions,
  incidentPage,
  subscribers,
  subscriberCount,
  subscriberLoading,
  monitorUptimeData,
  logRecords,
  incidentTimeline,
  paginatedIncidentTimeline,
  incidentTotalPages,
  pageStatus,
  statusInfo,
  activeIncidentCount,
  avgMonitorUptime,
  uptimeStatistics,
  openPublicPage,
  copySecureLink,
  handleRemoveSubscriber,
  handleAddSubscriber,
} = useStatusPageDetail(statusPageRef);

const incidentTotalCount = computed(() => incidentTimeline.value.length);
</script>

<template>
  <TfoDetailPanel
    :title="t('monitoring.statusPage.statusPageDetails')"
    icon="carbon:dashboard"
  >
    <template #foot>
      <div
        v-if="statusPage"
        class="drawer-footer"
      >
        <TfoButton
          variant="ghost"
          @click="layoutStore.toggleDetailPanel(false)"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:close" />
          </template>
          {{ t('common.close') }}
        </TfoButton>
      </div>
    </template>

    <!-- Header stat strip: Card Stat Panel (small) — 4 cards (2×2), real status-page data -->
    <template
      v-if="statusPage"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:status-change"
        :color="statusPage.overallStatus === 'operational' ? 'success' : statusPage.overallStatus.includes('outage') ? 'error' : 'warning'"
        :value-color="pageStatus.color"
        :label="t('monitoring.statusPage.status')"
        :value="statusInfo.label"
      />
      <TfoStatCard
        size="small"
        icon="carbon:chart-line"
        color="success"
        value-color="#22c55e"
        :label="t('monitoring.statusPage.avgUptime')"
        :value="`${avgMonitorUptime.toFixed(1)}%`"
      />
      <TfoStatCard
        size="small"
        icon="carbon:warning-alt"
        :color="activeIncidentCount > 0 ? 'error' : 'success'"
        :value-color="activeIncidentCount > 0 ? '#ef4444' : '#22c55e'"
        :label="t('monitoring.statusPage.activeIncidents')"
        :value="String(activeIncidentCount)"
      />
      <TfoStatCard
        size="small"
        icon="carbon:application"
        color="primary"
        value-color="#3b82f6"
        :label="t('monitoring.statusPage.monitors')"
        :value="String(statusPage.monitors.length)"
      />
    </template>

    <template #default>
      <div v-if="statusPage">
        <div class="detail-content">
          <StatusPageStatusBanner
            :page-status="pageStatus"
            :status-info="statusInfo"
            :title="statusPage.title"
          />

          <StatusPageBasicInfo
            :status-page="statusPage"
            :status-info="statusInfo"
            :page-status="pageStatus"
          />

          <StatusPageMonitors
            v-model:range="selectedBarRange"
            :monitors="monitorUptimeData"
            :count="statusPage.monitors.length"
            :time-range-options="timeRangeOptions"
          />

          <StatusPageTrend
            :monitor-uptime-data="monitorUptimeData"
            :incident-timeline="incidentTimeline"
          />

          <StatusPageUptimeStats :stats="uptimeStatistics" />

          <StatusPageLogs :logs="logRecords" />

          <StatusPageDisplaySettings :display="statusPage.display" />

          <StatusPageBranding :branding="statusPage.branding" />

          <StatusPageActions
            @view-page="openPublicPage"
            @copy-secure-link="copySecureLink"
            @edit="emit('edit', statusPage)"
            @manage-incidents="emit('manage-incidents', statusPage)"
            @delete="emit('delete', statusPage)"
          />

          <StatusPageSubscribers
            v-if="statusPage.display.allowSubscriptions"
            :subscribers="subscribers"
            :subscriber-count="subscriberCount"
            :subscriber-loading="subscriberLoading"
            @add="handleAddSubscriber"
            @remove="handleRemoveSubscriber"
          />

          <StatusPageIncidents
            v-model:page="incidentPage"
            :incidents="paginatedIncidentTimeline"
            :total="incidentTotalCount"
            :total-pages="incidentTotalPages"
          />

          <StatusPageRawJson :status-page="statusPage" />
        </div>
      </div>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/status-page/components/StatusPageDetailPanel.scss"></style>
