<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { NScrollbar, NTag } from "naive-ui";
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { levelColors, formatTimestamp } from "@/utils";
import type { LogLevel, LogPatternDetail } from "@/types";

const { t } = useI18n();

defineProps<{
  pattern: LogPatternDetail;
}>();

const emit = defineEmits<{
  close: [];
}>();

function getLevelStyle(level: LogLevel) {
  return levelColors[level] || levelColors.info;
}

function formatCount(count: number): string {
  return count.toLocaleString();
}
</script>

<template>
  <TfoCard
    class="pattern-details-panel"
    size="small"
  >
    <template #header>
      <div class="details-header">
        <span class="details-title">{{ t('telemetry.logs.patterns.detailsTitle') }}</span>
        <button
          class="tfo-icon-btn"
          @click="emit('close')"
        >
          <TfoIcon icon="close" />
        </button>
      </div>
    </template>

    <NScrollbar class="details-scrollbar">
      <div class="details-content">
        <div class="detail-section">
          <div class="detail-label">
            {{ t('telemetry.logs.patterns.pattern') }}
          </div>
          <div class="pattern-text-full">
            {{ pattern.pattern }}
          </div>
        </div>

        <div class="stats-grid">
          <div class="stat-item">
            <div class="stat-value">
              {{ formatCount(pattern.matches) }}
            </div>
            <div class="stat-label">
              {{ t('telemetry.logs.patterns.totalMatches') }}
            </div>
          </div>
          <div class="stat-item">
            <div class="stat-value">
              {{ pattern.level.toUpperCase() }}
            </div>
            <div class="stat-label">
              {{ t('telemetry.logs.patterns.level') }}
            </div>
          </div>
        </div>

        <div class="detail-section">
          <div class="detail-row">
            <div class="detail-label">
              {{ t('telemetry.logs.patterns.service') }}
            </div>
            <NTag
              size="small"
              type="info"
            >
              {{ pattern.service }}
            </NTag>
          </div>
          <div class="detail-row">
            <div class="detail-label">
              {{ t('telemetry.logs.patterns.level') }}
            </div>
            <NTag
              size="small"
              :bordered="false"
              :style="{
                backgroundColor: getLevelStyle(pattern.level).bg,
                color: getLevelStyle(pattern.level).color,
              }"
            >
              {{ pattern.level.toUpperCase() }}
            </NTag>
          </div>
        </div>

        <div class="detail-section">
          <div class="detail-row">
            <div class="detail-label">
              {{ t('telemetry.logs.patterns.firstSeen') }}
            </div>
            <span class="detail-value">{{ formatTimestamp(pattern.firstSeen) }}</span>
          </div>
          <div class="detail-row">
            <div class="detail-label">
              {{ t('telemetry.logs.patterns.lastSeen') }}
            </div>
            <span class="detail-value">{{ formatTimestamp(pattern.lastSeen) }}</span>
          </div>
        </div>

        <div class="tfo-divider" />

        <div class="detail-section">
          <div class="detail-label">
            {{ t('telemetry.logs.patterns.sampleEvents') }}
          </div>
          <div class="sample-events">
            <div
              v-for="i in 3"
              :key="i"
              class="sample-event"
            >
              <div class="event-timestamp">
                {{ formatTimestamp(Date.now() - i * 60000) }}
              </div>
              <div class="event-message">
                {{
                  pattern.pattern.replace(
                    /<\*>/g,
                    () =>
                      ["api/v1/users", "api/v2/orders", "db-primary", "150", "2500", "user-123"][
                        Math.floor(Math.random() * 6)
                      ],
                  )
                }}
              </div>
            </div>
          </div>
        </div>

        <div class="details-actions">
          <button class="tfo-btn tfo-btn--primary tfo-btn--block tfo-btn--sm">
            <TfoIcon icon="search" />
            {{ t('telemetry.logs.patterns.searchMatching') }}
          </button>
        </div>
      </div>
    </NScrollbar>
  </TfoCard>
</template>
