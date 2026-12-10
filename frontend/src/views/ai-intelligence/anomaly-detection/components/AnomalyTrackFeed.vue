<script setup lang="ts">
/**
 * AnomalyTrackFeed — a LIVE "Track" feed of incoming anomaly events (mirrors the
 * Logs live-stream tab): newest on top, a pulsing LIVE indicator + Pause/Resume,
 * and auto-refresh on the GLOBAL topbar interval (never a hardcoded setInterval).
 * Presentational over the events it is given; it asks the parent to re-fetch via
 * the `refresh` event while live.
 */
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { TfoIcon, TfoBadge, TfoButton, TfoEmptyState } from "@/platform";
import { formatDateTime } from "@/utils/format";
import { useAppStore } from "@/store/app";
import type { AnomalyEvent } from "@/types/ai-intelligence";

const props = withDefaults(
  defineProps<{
    events: AnomalyEvent[];
    loading?: boolean;
    /** Cap the feed length so a long-running live tail stays light. */
    maxItems?: number;
  }>(),
  { loading: false, maxItems: 40 },
);

const emit = defineEmits<{ refresh: [] }>();

const { t } = useI18n();
const appStore = useAppStore();

const live = ref(true);

const feed = computed(() =>
  [...props.events]
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, props.maxItems),
);

const severityVariant: Record<string, "error" | "warning" | "info"> = {
  critical: "error",
  warning: "warning",
};
const methodColor: Record<string, string> = {
  "z-score": "#8b5cf6",
  iqr: "#06b6d4",
  "isolation-forest": "#f59e0b",
  lstm: "#10b981",
  vae: "#ec4899",
  ensemble: "#3b82f6",
};
function scoreColor(score: number): string {
  if (score >= 0.8) return "#ef4444";
  if (score >= 0.6) return "#f59e0b";
  return "#06b6d4";
}

// ── Global auto-refresh (0 = OFF); re-arm on interval change; pause stops it ─────
let timer: ReturnType<typeof setInterval> | null = null;
function stopTimer() {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
function startTimer() {
  stopTimer();
  if (live.value && appStore.refreshInterval > 0) {
    timer = setInterval(() => emit("refresh"), appStore.refreshInterval);
  }
}
function toggleLive() {
  live.value = !live.value;
  if (live.value) emit("refresh");
  startTimer();
}

onMounted(startTimer);
onUnmounted(stopTimer);
watch(() => appStore.refreshInterval, startTimer);
watch(live, startTimer);
</script>

<template>
  <div class="anomaly-track">
    <div class="anomaly-track__bar">
      <span class="anomaly-track__status" :class="{ 'is-live': live }">
        <span class="anomaly-track__dot" />
        {{ live ? t("aiIntelligence.anomaly.track.live") : t("aiIntelligence.anomaly.track.paused") }}
      </span>
      <span class="anomaly-track__count">{{ feed.length }}</span>
      <span class="anomaly-track__subtitle">{{ t("aiIntelligence.anomaly.track.subtitle") }}</span>
      <div class="anomaly-track__spacer" />
      <TfoButton variant="ghost" size="sm" @click="toggleLive">
        <template #icon-left>
          <TfoIcon :icon="live ? 'carbon:pause' : 'carbon:play'" />
        </template>
        {{ live ? t("aiIntelligence.anomaly.track.pause") : t("aiIntelligence.anomaly.track.resume") }}
      </TfoButton>
    </div>

    <TfoEmptyState
      v-if="!loading && feed.length === 0"
      icon="carbon:pulse"
      :title="t('aiIntelligence.anomaly.track.empty')"
    />

    <TransitionGroup v-else tag="ul" name="track" class="anomaly-track__list">
      <li
        v-for="(ev, i) in feed"
        :key="ev.id"
        class="anomaly-track__item"
        :class="{ 'is-newest': i === 0 && live }"
      >
        <span
          class="anomaly-track__sev-bar"
          :style="{ backgroundColor: ev.severity === 'critical' ? '#ef4444' : '#f59e0b' }"
        />
        <span class="anomaly-track__time">{{ formatDateTime(ev.timestamp) }}</span>
        <span class="anomaly-track__metric">
          <span class="anomaly-track__metric-name">{{ ev.metricName }}</span>
          <span class="anomaly-track__metric-signal">{{ ev.signalType }}</span>
        </span>
        <TfoBadge :variant="severityVariant[ev.severity] ?? 'info'">{{ ev.severity }}</TfoBadge>
        <span class="anomaly-track__score" :style="{ color: scoreColor(ev.anomalyScore) }">
          {{ ev.anomalyScore.toFixed(3) }}
        </span>
        <span class="anomaly-track__sigma">{{ ev.sigmaLevel.toFixed(2) }}σ</span>
        <span
          class="anomaly-track__method"
          :style="{
            color: methodColor[ev.detectionMethod] ?? '#6b7280',
            borderColor: `${methodColor[ev.detectionMethod] ?? '#6b7280'}44`,
          }"
        >
          {{ ev.detectionMethod }}
        </span>
      </li>
    </TransitionGroup>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/ai-intelligence/anomaly-detection/components/AnomalyTrackFeed.scss"></style>
