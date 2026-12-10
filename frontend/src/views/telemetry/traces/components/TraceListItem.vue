<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { NTag, NTooltip } from "naive-ui";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import type { TraceSummary } from "@/types";

dayjs.extend(relativeTime);

const { t } = useI18n();

const props = defineProps<{
  trace: TraceSummary;
}>();

const emit = defineEmits<{
  (e: "click", trace: TraceSummary): void;
}>();

// Service color palette for consistent coloring
const serviceColors = [
  "#3b82f6", // blue
  "#22c55e", // green
  "#f59e0b", // amber
  "#8b5cf6", // purple
  "#ec4899", // pink
  "#06b6d4", // cyan
  "#f97316", // orange
  "#14b8a6", // teal
  "#6366f1", // indigo
  "#84cc16", // lime
];

function getServiceColor(service: string): string {
  // Simple hash-based color selection for consistent colors per service
  let hash = 0;
  for (let i = 0; i < service.length; i++) {
    hash = service.charCodeAt(i) + ((hash << 5) - hash);
  }
  return serviceColors[Math.abs(hash) % serviceColors.length];
}

// Format duration for display
function formatDuration(ms: number): string {
  if (ms < 1) return `${(ms * 1000).toFixed(0)}μs`;
  if (ms < 1000) return `${ms.toFixed(0)}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(2)}s`;
  return `${(ms / 60000).toFixed(2)}m`;
}

// Relative time display
const relativeTimeText = computed(() => dayjs(props.trace.startTime).fromNow());

// Formatted exact time for tooltip
const exactTime = computed(() =>
  dayjs(props.trace.startTime).format("YYYY-MM-DD HH:mm:ss"),
);

// Service breakdown with counts
const serviceBreakdown = computed(() => {
  const services = props.trace.services || [];
  // Count occurrences (or just show unique services)
  const counts: Record<string, number> = {};
  services.forEach((s) => {
    counts[s] = (counts[s] || 0) + 1;
  });
  return Object.entries(counts).map(([name, count]) => ({
    name,
    count,
    color: getServiceColor(name),
  }));
});

function handleClick() {
  emit("click", props.trace);
}
</script>

<template>
  <div
    class="trace-list-item"
    :class="{ 'trace-list-item--error': trace.errorCount > 0 }"
    @click="handleClick"
  >
    <!-- Status accent bar -->
    <div class="trace-status-bar" />

    <!-- Main content -->
    <div class="trace-body">
      <!-- Row 1: service::operation + time -->
      <div class="trace-row trace-row--header">
        <div class="trace-identity">
          <span class="trace-service">{{ trace.rootService }}</span>
          <span class="trace-separator">/</span>
          <span class="trace-operation">{{ trace.rootOperation }}</span>
        </div>
        <NTooltip>
          <template #trigger>
            <span class="trace-time">{{ relativeTimeText }}</span>
          </template>
          {{ exactTime }}
        </NTooltip>
      </div>

      <!-- Row 2: trace ID + stats -->
      <div class="trace-row trace-row--meta">
        <span class="trace-id">
          <TfoIcon icon="data-base" class="trace-id-icon" />
          {{ (trace.traceId ?? '').slice(0, 8) }}
        </span>

        <div class="trace-stats">
          <NTooltip>
            <template #trigger>
              <span class="stat-chip stat-chip--duration">
                <TfoIcon icon="time" />
                {{ formatDuration(trace.duration) }}
              </span>
            </template>
            {{ t('telemetry.traces.fields.duration') }}
          </NTooltip>

          <NTooltip>
            <template #trigger>
              <span class="stat-chip stat-chip--spans">
                <TfoIcon icon="flow" />
                {{ trace.spanCount }}s
              </span>
            </template>
            {{ t('telemetry.traces.listItem.spans', { n: trace.spanCount }) }}
          </NTooltip>

          <NTooltip v-if="trace.errorCount > 0">
            <template #trigger>
              <span class="stat-chip stat-chip--errors">
                <TfoIcon icon="warning-alt" />
                {{ trace.errorCount }}e
              </span>
            </template>
            {{ t('telemetry.traces.listItem.errors', { n: trace.errorCount }, trace.errorCount) }}
          </NTooltip>

          <NTooltip v-if="trace.hasLogs">
            <template #trigger>
              <span class="stat-chip stat-chip--logs">
                <TfoIcon icon="document" />
                {{ t('telemetry.traces.listItem.logs') }}
              </span>
            </template>
            {{ t('telemetry.traces.listItem.correlatedLogs') }}
          </NTooltip>
        </div>
      </div>

      <!-- Row 3: service tags (only if multiple services) -->
      <div
        v-if="serviceBreakdown.length > 1"
        class="trace-row trace-row--services"
      >
        <NTag
          v-for="svc in serviceBreakdown"
          :key="svc.name"
          size="tiny"
          :bordered="false"
          :style="{ backgroundColor: `${svc.color}18`, color: svc.color }"
        >
          {{ svc.name }}
        </NTag>
      </div>
    </div>
  </div>
</template>
