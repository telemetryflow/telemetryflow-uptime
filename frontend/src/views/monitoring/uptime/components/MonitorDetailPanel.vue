<script setup lang="ts">
/**
 * Monitor Detail Panel — Drawer View (thin orchestrator)
 *
 * Shell refactor: the TfoDetailPanel drawer is preserved verbatim, but its
 * large body + all data/derived logic are extracted. Data, fetch, timers and
 * heavy computeds live in `useMonitorDetail`; each visual section is a
 * self-contained component under ./monitor-details/. Behaviour + appearance
 * are unchanged — this is a pure structural split.
 */
import { watch } from "vue";
import { useI18n } from "vue-i18n";
import { NButton } from "naive-ui";
import type { Monitor } from "@/types/uptime";
import { useLayoutStore } from "@/platform/stores/layout";
import {
  useMonitorDetail,
  MonitorDetailStats,
  MonitorDetailInfo,
  MonitorDetailUptime,
  MonitorDetailNotifications,
  MonitorDetailEvents,
  MonitorDetailLogs,
  MonitorDetailRawJson,
} from "./monitor-details";

const props = defineProps<{
  show: boolean;
  monitor: Monitor | null;
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
  edit: [monitor: Monitor];
  pause: [monitor: Monitor];
  resume: [monitor: Monitor];
  delete: [monitor: Monitor];
}>();

// Bridge the parent's v-model:show with TfoDetailPanel's layout-store open state
// so the existing index.vue wiring keeps working without changes.
const layoutStore = useLayoutStore();
const { t } = useI18n();
watch(() => props.show, (v) => layoutStore.toggleDetailPanel(v), { immediate: true });
watch(() => layoutStore.detailPanelOpen, (v) => { if (!v) emit("update:show", false); });

const detail = useMonitorDetail(props);
</script>

<template>
  <TfoDetailPanel
    :title="t('monitoring.uptime.detail.title')"
    icon="carbon:activity"
  >
    <!-- KPI stat cards row pinned under the header (mirrors Agent detail #stats) -->
    <template
      v-if="monitor"
      #stats
    >
      <MonitorDetailStats
        :monitor="monitor"
        :stats="detail.stats.value"
        :status-color="detail.monitorStatus.value.color"
        :format-interval="detail.formatInterval"
      />
    </template>

    <template #foot>
      <NButton
        v-if="monitor"
        type="primary"
        ghost        @click="layoutStore.toggleDetailPanel(false)"
      >
        <template #icon>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </NButton>
    </template>

    <template v-if="monitor">
      <div class="detail-content">
        <!-- Status banner + Basic Information + Check Configuration + SSL -->
        <MonitorDetailInfo
          :monitor="monitor"
          :monitor-status="detail.monitorStatus.value"
          :type-info="detail.typeInfo.value"
          :url-info="detail.urlInfo.value"
          :ssl-cert-info="detail.sslCertInfo.value"
          :format-timestamp="detail.formatTimestamp"
        />

        <!-- Uptime Statistics + Response Time Trends + Check History -->
        <MonitorDetailUptime
          :monitor="monitor"
          :stats="detail.stats.value"
          :uptime-data="detail.uptimeData.value"
          :response-time-series="detail.responseTimeSeries.value"
          :check-history-bars="detail.checkHistoryBars.value"
          :check-history-badges="detail.checkHistoryBadges.value"
          :format-timestamp="detail.formatTimestamp"
        />

        <!-- Monitor Logs — ad-hoc log records (one row per check) -->
        <MonitorDetailLogs :logs="detail.checks.value" />

        <!-- Tags + Notification + Actions -->
        <MonitorDetailNotifications
          :monitor="monitor"
          :monitor-channels="detail.monitorChannels.value"
          :get-channel-color="detail.getChannelColor"
          :get-channel-icon="detail.getChannelIcon"
          @edit="emit('edit', $event)"
          @pause="emit('pause', $event)"
          @resume="emit('resume', $event)"
          @delete="emit('delete', $event)"
        />

        <!-- Events + Alert History -->
        <MonitorDetailEvents
          :monitor-events="detail.monitorEvents.value"
          :alert-history="detail.alertHistory.value"
          :format-timestamp="detail.formatTimestamp"
          :format-relative-time="detail.formatRelativeTime"
          :get-alert-type-color="detail.getAlertTypeColor"
          :get-alert-severity-color="detail.getAlertSeverityColor"
        />

        <!-- Raw JSON (mirrors Agent / Infra VM detail) -->
        <MonitorDetailRawJson :monitor="monitor" />
      </div>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/uptime/components/MonitorDetailPanel.scss"></style>
