<script setup lang="ts">
import { NTag, NTooltip } from "naive-ui";
import { TfoSelect, TfoSectionLabel } from "@/platform";
import type { BarEntry } from "@/composables/useUptimeBars";
import { getUptimeColor } from "./useStatusPageDetail";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

interface MonitorUptimeRow {
  id: string;
  name: string;
  uptime: number;
  status: string;
  responseTime: number;
  bars: BarEntry[];
  hasSsl: boolean | undefined;
  sslDays: number | undefined;
  sslValid: boolean | undefined;
}

defineProps<{
  monitors: MonitorUptimeRow[];
  count: number;
  timeRangeOptions: { label: string; value: number }[];
}>();

const selectedBarRange = defineModel<number>("range", { required: true });
</script>

<template>
  <div class="detail-section">
    <TfoSectionLabel
      icon="carbon:application"
      :label="t('monitoring.statusPage.linkedMonitors', { n: count })"
    >
      <template #actions>
        <TfoSelect
          v-model:value="selectedBarRange"
          :options="timeRangeOptions"
          size="tiny"
          class="range-select"
          :consistent-menu-width="false"
        />
      </template>
    </TfoSectionLabel>
    <div class="monitors-list">
      <div
        v-if="monitors.length === 0"
        class="empty-state"
      >
        <TfoIcon
          icon="carbon:application"
          class="empty-icon"
        />
        <span>{{ t('monitoring.statusPage.noMonitorsLinked') }}</span>
      </div>
      <div
        v-for="monitor in monitors"
        :key="monitor.id"
        class="monitor-item"
      >
        <div class="monitor-header">
          <div class="monitor-name">
            <span
              class="status-dot"
              :style="{ backgroundColor: monitor.status === 'up' ? '#22c55e' : monitor.status === 'degraded' ? '#f59e0b' : '#ef4444' }"
            />
            {{ monitor.name }}
            <!-- SSL expiry badge -->
            <template v-if="monitor.hasSsl">
              <NTooltip
                trigger="hover"
                placement="top"
              >
                <template #trigger>
                  <NTag
                    :type="monitor.sslValid === false ? 'error' : monitor.sslDays === undefined ? 'default' : monitor.sslDays > 30 ? 'success' : monitor.sslDays > 14 ? 'warning' : 'error'"
                    size="tiny"
                    round
                    :bordered="false"
                    style="margin-left: 4px; cursor: default"
                  >
                    <template #icon>
                      <TfoIcon :icon="monitor.sslValid === false ? 'carbon:certificate' : monitor.sslDays !== undefined && monitor.sslDays <= 14 ? 'carbon:warning-filled' : 'carbon:security'" />
                    </template>
                    {{ monitor.sslValid === false ? t('monitoring.statusPage.sslInvalid') : monitor.sslDays !== undefined ? `${monitor.sslDays}d` : t('monitoring.statusPage.ssl') }}
                  </NTag>
                </template>
                <div style="line-height: 1.6">
                  <div style="font-weight: 600">
                    {{ t('monitoring.statusPage.sslCertificate') }}
                  </div>
                  <div
                    v-if="monitor.sslValid === false"
                    style="color: #ef4444"
                  >
                    {{ t('monitoring.statusPage.certificateInvalid') }}
                  </div>
                  <div v-else-if="monitor.sslDays !== undefined">
                    <i18n-t keypath="monitoring.statusPage.expiresInDays" tag="span" scope="global">
                      <template #days>
                        <strong>{{ t('monitoring.statusPage.daysValue', { n: monitor.sslDays }) }}</strong>
                      </template>
                    </i18n-t>
                  </div>
                  <div v-else>
                    {{ t('monitoring.statusPage.valid') }}
                  </div>
                </div>
              </NTooltip>
            </template>
          </div>
          <div class="monitor-stats">
            <span
              class="uptime-value"
              :style="{ color: getUptimeColor(monitor.uptime) }"
            >
              {{ monitor.uptime.toFixed(2) }}%
            </span>
            <span class="response-time">{{ monitor.responseTime }}ms</span>
          </div>
        </div>
        <!-- Vertical Status Bars (3-days time-bucket from real check data) -->
        <div class="vertical-bars-container">
          <NTooltip
            v-for="(bar, i) in monitor.bars"
            :key="i"
            trigger="hover"
            placement="top"
          >
            <template #trigger>
              <div
                class="vertical-bar"
                :style="{ backgroundColor: bar.color }"
              />
            </template>
            <div class="bar-tooltip">
              <div
                class="bar-tooltip-status"
                :style="{ color: bar.color }"
              >
                {{ bar.statusLabel }}
              </div>
              <div v-if="bar.avgResponseTime">
                {{ bar.avgResponseTime }}ms
              </div>
              <div class="bar-tooltip-time">
                {{ bar.timestamp }}
              </div>
            </div>
          </NTooltip>
        </div>
        <div class="bars-range-label">
          <span>{{ t('monitoring.statusPage.older') }}</span>
          <span>{{ t('monitoring.statusPage.recent') }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/status-page/components/StatusPageDetailPanel.scss"></style>
