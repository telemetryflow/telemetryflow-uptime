<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { NCard, NSpace, NTooltip, NProgress, NTag } from 'naive-ui';
import { TfoIcon } from '@/platform'
import type { AuroraWaitEvent } from '@/types/db-monitoring-aws-rds-aurora';

const props = defineProps<{
  waitEvents: AuroraWaitEvent[];
  totalLoad: number;
}>();

const { t } = useI18n();

const sortedEvents = computed(() =>
  [...props.waitEvents].sort((a, b) => b.pct - a.pct)
);

function getEventColor(event: AuroraWaitEvent): string {
  if (event.isAuroraStorage) return '#f0a020';
  switch (event.waitEventType) {
    case 'CPU': return '#2080f0';
    case 'IO': return '#18a058';
    case 'Lock': return '#d03050';
    case 'Latch': return '#8a2be2';
    default: return '#8a8a8a';
  }
}

function getTooltipContent(event: AuroraWaitEvent): string {
  if (event.isAuroraStorage) {
    return t('monitoring.database.awsRdsAurora.waitEvent.auroraStorageTooltip', { event: event.waitEvent });
  }
  return `${event.waitEventType}: ${event.waitEvent}`;
}
</script>

<template>
  <TfoCard
    :title="t('monitoring.database.awsRdsAurora.waitEvent.title')"
    size="small"
  >
    <div class="wait-event-list">
      <div
        v-for="event in sortedEvents"
        :key="event.waitEvent"
        class="wait-event-row"
      >
        <NSpace
          align="center"
          justify="space-between"
          :size="8"
        >
          <NSpace
            align="center"
            :size="8"
          >
            <NTooltip>
              <template #trigger>
                <div
                  class="color-indicator"
                  :style="{ backgroundColor: getEventColor(event) }"
                />
              </template>
              {{ getTooltipContent(event) }}
            </NTooltip>
            <span class="event-name">{{ event.waitEvent }}</span>
            <NTag
              v-if="event.isAuroraStorage"
              size="tiny"
              type="warning"
              :bordered="false"
            >
              Aurora
            </NTag>
            <NTag
              size="tiny"
              :bordered="false"
              :style="{ color: getEventColor(event) }"
            >
              {{ event.waitEventType }}
            </NTag>
          </NSpace>
          <NSpace
            align="center"
            :size="8"
          >
            <span class="event-load">{{ event.totalLoad.toFixed(2) }} AAS</span>
            <span class="event-pct">{{ event.pct.toFixed(1) }}%</span>
          </NSpace>
        </NSpace>
        <NProgress
          type="line"
          :percentage="event.pct"
          :show-indicator="false"
          :height="6"
          :color="getEventColor(event)"
          rail-color="var(--n-border-color)"
        />
      </div>
    </div>

    <div
      v-if="totalLoad > 0"
      class="total-load"
    >
      <NSpace
        align="center"
        :size="6"
      >
        <TfoIcon
          icon="carbon:chart-bar"
          width="16"
        />
        <span class="text-sm">{{ t('monitoring.database.awsRdsAurora.waitEvent.totalDbLoad') }}: <strong>{{ totalLoad.toFixed(2) }} AAS</strong></span>
      </NSpace>
    </div>
  </TfoCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/aws-rds-aurora/components/WaitEventBreakdown.scss"></style>
