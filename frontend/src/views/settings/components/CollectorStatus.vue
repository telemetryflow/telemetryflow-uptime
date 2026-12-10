<script setup lang="ts">
import { computed } from "vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { TfoBadge, TfoEmptyState } from "@/platform";
import { useI18n } from "vue-i18n";
import { useAppStore } from "@/store";

const { t } = useI18n();
const appStore = useAppStore();

const status = computed(() => appStore.collectorStatus);

// Collector version from backend response
const collectorVersion = computed(
  () => status.value?.collectorVersion || status.value?.version || "N/A",
);

/**
 * Parse a duration string like "2h35m10s" or "72h5m" into milliseconds.
 */
function parseDurationString(s: string): number | null {
  const re = /(?:(\d+)d)?(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/;
  const m = re.exec(s);
  if (!m || !m[0]) return null;
  const days = parseInt(m[1] || "0", 10);
  const hours = parseInt(m[2] || "0", 10);
  const minutes = parseInt(m[3] || "0", 10);
  const seconds = parseInt(m[4] || "0", 10);
  return (days * 86400 + hours * 3600 + minutes * 60 + seconds) * 1000 || null;
}

function formatMs(uptimeMs: number): string {
  if (uptimeMs < 0) return "N/A";
  const seconds = Math.floor(uptimeMs / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) return `${days}d ${hours % 24}h`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}

// Uptime: prefer collector uptime field, fallback to snapshot (earliest data)
const formattedUptime = computed(() => {
  if (!status.value) return "N/A";

  const raw = status.value.uptime;
  if (raw != null) {
    if (typeof raw === "number" && raw > 0) return formatMs(raw * 1000);
    if (typeof raw === "string") {
      const ms = parseDurationString(raw);
      if (ms) return formatMs(ms);
    }
  }

  if (status.value.snapshot) {
    const snapshotTime = new Date(status.value.snapshot).getTime();
    const uptimeMs = Date.now() - snapshotTime;
    if (uptimeMs > 0 && uptimeMs < 5 * 365.25 * 86400 * 1000) {
      return formatMs(uptimeMs);
    }
  }

  return "N/A";
});

// ── Derived component health ─────────────────────────────────────────────────
const collectorReachable = computed(
  () => !!(status.value?.collectorReachable || status.value?.connected),
);
const dataFlowing = computed(() => {
  const s = status.value;
  if (!s) return false;
  return !!s.dataFlowing || s.metrics.received + s.logs.received + s.traces.received > 0;
});
const clickhouseAlive = computed(() => !!status.value?.clickhouseAlive);
const totalErrors = computed(() => {
  const s = status.value;
  if (!s) return 0;
  return s.metrics.errors + s.logs.errors + s.traces.errors;
});

// "Last data received" — the earliest-data snapshot timestamp, timezone-aware.
const lastDataAt = computed(() => {
  const snap = status.value?.snapshot;
  if (!snap) return "—";
  const d = new Date(snap);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString();
});

function count(n: number): string {
  return n.toLocaleString();
}
</script>

<template>
  <n-card class="settings-card colorful-card">
    <template #header>
      <div class="card-header-content">
        <div
          class="header-icon-wrapper"
          style="background: linear-gradient(135deg, #0ba360 0%, #3cba92 100%)"
        >
          <TfoIcon icon="carbon:activity" :width="20" :height="20" />
        </div>
        <div class="header-text">
          <div class="header-title">{{ t('settings.collector.title') }}</div>
          <div class="header-subtitle">{{ t('settings.platformStatus.subtitle') }}</div>
        </div>
        <div v-if="status" class="header-actions">
          <TfoBadge :variant="dataFlowing ? 'success' : 'warning'" :pulse="dataFlowing">
            {{ dataFlowing ? t('settings.platformStatus.ingesting') : t('settings.platformStatus.noData') }}
          </TfoBadge>
        </div>
      </div>
    </template>

    <div v-if="status" class="settings-section">
      <!-- TFO Collector -->
      <div class="setting-item colorful-item">
        <div
          class="setting-icon-box"
          style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
        >
          <TfoIcon icon="carbon:collaborate" :width="24" :height="24" />
        </div>
        <div class="setting-info">
          <div class="setting-label">{{ t('settings.platformStatus.collector') }}</div>
          <div class="setting-description">
            v{{ collectorVersion }} · {{ t('settings.collector.uptime') }} {{ formattedUptime }}
          </div>
        </div>
        <div class="setting-control">
          <TfoBadge :variant="collectorReachable ? 'success' : 'error'">
            {{ collectorReachable ? t('settings.platformStatus.reachable') : t('settings.platformStatus.unreachable') }}
          </TfoBadge>
        </div>
      </div>

      <!-- TFO Agent -->
      <div class="setting-item colorful-item">
        <div
          class="setting-icon-box"
          style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)"
        >
          <TfoIcon icon="carbon:bot" :width="24" :height="24" />
        </div>
        <div class="setting-info">
          <div class="setting-label">{{ t('settings.platformStatus.agent') }}</div>
          <div class="setting-description">{{ t('settings.platformStatus.telemetryPipeline') }}</div>
        </div>
        <div class="setting-control">
          <TfoBadge :variant="dataFlowing ? 'success' : 'warning'">
            {{ dataFlowing ? t('settings.platformStatus.ingesting') : t('settings.platformStatus.noData') }}
          </TfoBadge>
        </div>
      </div>

      <!-- ClickHouse Storage -->
      <div class="setting-item colorful-item">
        <div
          class="setting-icon-box"
          style="background: linear-gradient(135deg, #30cfd0 0%, #330867 100%)"
        >
          <TfoIcon icon="carbon:data-base" :width="24" :height="24" />
        </div>
        <div class="setting-info">
          <div class="setting-label">{{ t('settings.platformStatus.clickhouse') }}</div>
          <div class="setting-description">{{ t('settings.platformStatus.storageDesc') }}</div>
        </div>
        <div class="setting-control">
          <TfoBadge :variant="clickhouseAlive ? 'success' : 'error'">
            {{ clickhouseAlive ? t('settings.platformStatus.alive') : t('settings.platformStatus.down') }}
          </TfoBadge>
        </div>
      </div>

      <!-- Metrics -->
      <div class="setting-item colorful-item">
        <div
          class="setting-icon-box"
          style="background: linear-gradient(135deg, #2af598 0%, #009efd 100%)"
        >
          <TfoIcon icon="carbon:chart-line" :width="24" :height="24" />
        </div>
        <div class="setting-info">
          <div class="setting-label">{{ t('settings.collector.metricsReceived') }}</div>
          <div class="setting-description">{{ t('settings.platformStatus.metrics') }}</div>
        </div>
        <div class="setting-control">
          <span class="ingest-value">{{ count(status.metrics.received) }}</span>
          <TfoBadge v-if="status.metrics.errors > 0" variant="error">
            {{ t('settings.platformStatus.errorsN', { n: count(status.metrics.errors) }) }}
          </TfoBadge>
        </div>
      </div>

      <!-- Logs -->
      <div class="setting-item colorful-item">
        <div
          class="setting-icon-box"
          style="background: linear-gradient(135deg, #fa709a 0%, #fee140 100%)"
        >
          <TfoIcon icon="carbon:catalog" :width="24" :height="24" />
        </div>
        <div class="setting-info">
          <div class="setting-label">{{ t('settings.collector.logsReceived') }}</div>
          <div class="setting-description">{{ t('settings.platformStatus.logs') }}</div>
        </div>
        <div class="setting-control">
          <span class="ingest-value">{{ count(status.logs.received) }}</span>
          <TfoBadge v-if="status.logs.errors > 0" variant="error">
            {{ t('settings.platformStatus.errorsN', { n: count(status.logs.errors) }) }}
          </TfoBadge>
        </div>
      </div>

      <!-- Traces -->
      <div class="setting-item colorful-item">
        <div
          class="setting-icon-box"
          style="background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%)"
        >
          <TfoIcon icon="carbon:flow" :width="24" :height="24" />
        </div>
        <div class="setting-info">
          <div class="setting-label">{{ t('settings.collector.tracesReceived') }}</div>
          <div class="setting-description">{{ t('settings.platformStatus.traces') }}</div>
        </div>
        <div class="setting-control">
          <span class="ingest-value">{{ count(status.traces.received) }}</span>
          <TfoBadge v-if="status.traces.errors > 0" variant="error">
            {{ t('settings.platformStatus.errorsN', { n: count(status.traces.errors) }) }}
          </TfoBadge>
        </div>
      </div>

      <!-- Total errors -->
      <div class="setting-item colorful-item">
        <div
          class="setting-icon-box"
          style="background: linear-gradient(135deg, #ee0979 0%, #ff6a00 100%)"
        >
          <TfoIcon icon="carbon:warning-alt" :width="24" :height="24" />
        </div>
        <div class="setting-info">
          <div class="setting-label">{{ t('settings.collector.errors') }}</div>
          <div class="setting-description">{{ t('settings.platformStatus.errorsDesc') }}</div>
        </div>
        <div class="setting-control">
          <span class="ingest-value" :class="{ 'is-error': totalErrors > 0 }">{{ count(totalErrors) }}</span>
        </div>
      </div>

      <!-- Last data received -->
      <div class="setting-item colorful-item">
        <div
          class="setting-icon-box"
          style="background: linear-gradient(135deg, #a1c4fd 0%, #c2e9fb 100%)"
        >
          <TfoIcon icon="carbon:time" :width="24" :height="24" />
        </div>
        <div class="setting-info">
          <div class="setting-label">{{ t('settings.platformStatus.lastData') }}</div>
          <div class="setting-description">{{ t('settings.platformStatus.lastDataDesc') }}</div>
        </div>
        <div class="setting-control">
          <span class="ingest-value">{{ lastDataAt }}</span>
        </div>
      </div>
    </div>

    <div v-else class="card-content-padded">
      <TfoEmptyState
        icon="carbon:connection-signal-off"
        :title="t('settings.collector.empty.title')"
        :body="t('settings.collector.empty.body')"
      />
    </div>
  </n-card>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/_settings-cards.scss"></style>
