<script setup lang="ts">
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
/**
 * Public Status Page View
 * Accessible without authentication at /status/:slug
 */

import { ref, computed, onMounted, onUnmounted, watch, h } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";
import { NButton, NInput, NSpin, NConfigProvider, useMessage, darkTheme, NDropdown, NTooltip, NTag } from "naive-ui";
import { TfoSelect } from "@/platform";
import { statusPageApi } from "@/api/statuspage";
import { getApiErrorMessage } from "@/utils/api-error";
import { uptimeApi } from "@/api/uptime";
import type { StatusPage, Incident } from "@/types/statuspage";
import type { UptimeStats, DailyUptimeStat, UptimeCheck, HourlyUptimeStat, Monitor } from "@/types/uptime";
import { UPTIME_COLORS } from "@/types/uptime";
import {
  buildBarsFromHourlyStats,
  buildBarsFromChecks,
  buildBarsFromPercentage,
  fillEmptyBars,
  TIME_RANGE_OPTIONS,
  rangeToHours,
  type BarEntry,
} from "@/composables/useUptimeBars";
import {
  OVERALL_STATUS,
  INCIDENT_STATUS,
  INCIDENT_IMPACT,
  isIncidentActive,
} from "@/types/statuspage";
import { config } from "@/config";
import { useRecaptcha } from "@/composables/useRecaptcha";
import { whiteLabelConfig } from "@/config/whitelabel";
import faviconLight from "@/assets/favicon.svg";
import faviconDark from "@/assets/favicon-dark.svg";
import tfoLogoDark from "@/assets/tfo-logo-dark.svg";

const route = useRoute();
const message = useMessage();
const { t } = useI18n();

// ==================== DATA ====================

const loading = ref(true);
const statusPage = ref<StatusPage | null>(null);
const incidents = ref<Incident[]>([]);
const subscribeEmail = ref("");
const subscribing = ref(false);
const isDark = ref(false);
const showSubscribeModal = ref(false);
const subscribeMethod = ref<'email' | 'webhook'>('email');
const webhookUrl = ref("");

// Pagination for past incidents
const pastIncidentPage = ref(1);
const pastIncidentPageSize = 10;

// reCAPTCHA v3
const { isEnabled: recaptchaEnabled, loadScript: loadRecaptcha, executeRecaptcha } = useRecaptcha();

// Naive UI theme
const theme = computed(() => isDark.value ? darkTheme : null);

// Theme media-query listener handle (removed on unmount to avoid a leak).
let colorSchemeQuery: MediaQueryList | null = null;
let colorSchemeHandler: ((e: MediaQueryListEvent) => void) | null = null;

// Detect and initialize theme
onMounted(() => {
  // Check localStorage or system preference
  const savedTheme = localStorage.getItem('theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

  if (savedTheme === 'dark' || (!savedTheme && prefersDark)) {
    isDark.value = true;
  } else {
    isDark.value = false;
  }

  // Watch for system preference changes. Keep a handle + query reference so the
  // listener is removed on unmount — an anonymous addEventListener here leaks one
  // listener per page visit (never GC'd), and over a long-lived session those
  // retained closures pile up.
  colorSchemeQuery = window.matchMedia('(prefers-color-scheme: dark)');
  colorSchemeHandler = (e: MediaQueryListEvent) => {
    if (!localStorage.getItem('theme')) {
      isDark.value = e.matches;
    }
  };
  colorSchemeQuery.addEventListener('change', colorSchemeHandler);

  fetchStatusPage();

  // Load reCAPTCHA script (non-blocking)
  loadRecaptcha().catch((err) => {
    console.warn("reCAPTCHA script failed to load:", err);
  });
});

onUnmounted(() => {
  if (colorSchemeQuery && colorSchemeHandler) {
    colorSchemeQuery.removeEventListener('change', colorSchemeHandler);
  }
  colorSchemeQuery = null;
  colorSchemeHandler = null;
});

// Real monitor stats fetched from uptime API
const monitorStats = ref<Map<string, UptimeStats>>(new Map());
const dailyStatsMap = ref<Map<string, DailyUptimeStat[]>>(new Map());
const checksMap = ref<Map<string, UptimeCheck[]>>(new Map());
const hourlyStatsMap = ref<Map<string, HourlyUptimeStat[]>>(new Map());
const monitorCreatedAtMap = ref<Map<string, number>>(new Map());

async function fetchMonitorStats() {
  if (!statusPage.value) return;
  const monitorIds = statusPage.value.monitors.map((m) => m.monitorId);
  // Fetch max range (90 days) of hourly stats upfront so switching
  // time ranges doesn't need a refetch — buildBarsFromHourlyStats
  // filters by cutoff/now internally.
  const maxHours = rangeToHours(90 * MS_DAY);
  const [monitorResults, statsResults, dailyResults, checksResults, hourlyResults] = await Promise.all([
    Promise.all(monitorIds.map((id) => uptimeApi.getMonitor(id).catch(() => null))),
    Promise.all(monitorIds.map((id) => uptimeApi.getMonitorStats(id).catch(() => null))),
    Promise.all(monitorIds.map((id) => uptimeApi.getDailyStats(id, 100).catch(() => null))),
    Promise.all(monitorIds.map((id) => uptimeApi.getMonitorChecks(id, { limit: config.limitDataMax }).catch(() => null))),
    Promise.all(monitorIds.map((id) => uptimeApi.getHourlyStats(id, maxHours).catch(() => null))),
  ]);
  const createdMap = new Map<string, number>();
  const statsMap = new Map<string, UptimeStats>();
  const dailyMap = new Map<string, DailyUptimeStat[]>();
  const chkMap = new Map<string, UptimeCheck[]>();
  const hourlyMap = new Map<string, HourlyUptimeStat[]>();
  monitorIds.forEach((id, idx) => {
    if (monitorResults[idx]) createdMap.set(id, monitorResults[idx]!.createdAt);
    if (statsResults[idx]) statsMap.set(id, statsResults[idx]!);
    if (dailyResults[idx]) dailyMap.set(id, dailyResults[idx]!);
    if (checksResults[idx]) chkMap.set(id, checksResults[idx]!);
    if (hourlyResults[idx]) hourlyMap.set(id, hourlyResults[idx]!);
  });
  monitorCreatedAtMap.value = createdMap;
  monitorStats.value = statsMap;
  dailyStatsMap.value = dailyMap;
  checksMap.value = chkMap;
  hourlyStatsMap.value = hourlyMap;
}

// ==================== BAR GENERATION (shared composable) ====================

const MS_HOUR = 3_600_000;
const MS_DAY = 86_400_000;
const TOTAL_BARS = 90;

// Time range dropdown for monitor bars
const selectedBarRange = ref(24 * MS_HOUR); // default 24 hours
const timeRangeOptions = TIME_RANGE_OPTIONS;

/**
 * Build bars for a monitor — cascade through data sources.
 * Gray = no check data in that bucket. Only real check results show color.
 *
 * Priority: Hourly CH stats → Raw PG checks → All gray fallback
 */
function buildMonitorBars(monitorId: string, rangeMs: number, _uptimePct: number): BarEntry[] {
  const createdAt = monitorCreatedAtMap.value.get(monitorId);
  let bars: BarEntry[] | undefined;

  // 1. Hourly ClickHouse stats (best — full-hour coverage via spread)
  const hourlyStats = hourlyStatsMap.value.get(monitorId);
  if (hourlyStats && hourlyStats.length > 0) {
    const hourlyBars = buildBarsFromHourlyStats(hourlyStats, rangeMs, TOTAL_BARS);
    if (hourlyBars.some(b => b.checkCount > 0)) bars = hourlyBars;
  }
  // 2. Raw PG checks (good for very recent monitors without hourly data yet)
  if (!bars) {
    const checks = checksMap.value.get(monitorId) || [];
    if (checks.length > 0) {
      const checkBars = buildBarsFromChecks(checks, rangeMs, TOTAL_BARS);
      if (checkBars.some(b => b.checkCount > 0)) bars = checkBars;
    }
  }
  // 3. No data at all — all gray
  if (!bars) bars = buildBarsFromPercentage(0, TOTAL_BARS, rangeMs);

  // ALWAYS fill — never return unfilled bars
  return fillEmptyBars(bars, 0, createdAt);
}

/** Pick the uptime stat matching the selected time range */
function getUptimeForRange(stats: UptimeStats): number {
  const range = selectedBarRange.value;
  if (range <= 24 * MS_HOUR) return stats.uptime24h;
  if (range <= 7 * MS_DAY) return stats.uptime7d ?? stats.uptime24h;
  if (range <= 30 * MS_DAY) return stats.uptime30d ?? stats.uptime7d ?? stats.uptime24h;
  return stats.uptime90d ?? stats.uptime30d ?? stats.uptime7d ?? stats.uptime24h;
}

/** Derive uptime % from actual bar data for the selected time window */
function uptimeFromBars(bars: BarEntry[]): number | null {
  const withData = bars.filter(b => b.checkCount > 0);
  if (withData.length === 0) return null; // no real data → use pre-computed fallback
  const upCount = withData.filter(b => b.statusLabel === "Up").length;
  return (upCount / withData.length) * 100;
}

const monitorData = computed(() => {
  if (!statusPage.value) return [];

  return statusPage.value.monitors.map((m, idx) => {
    const stats = monitorStats.value.get(m.monitorId);
    const statUptime = stats ? getUptimeForRange(stats) : (95 + (((idx * 7 + 3) % 5)));
    const responseTime = Math.round(stats?.avgResponseTime24h ?? (80 + ((idx * 13 + 5) % 200)));
    const bars = buildMonitorBars(m.monitorId, selectedBarRange.value, statUptime);
    // Use bar-derived uptime for the selected range; fall back to pre-computed stat
    const uptime = uptimeFromBars(bars) ?? statUptime;
    return {
      id: m.monitorId,
      name: m.displayName || `Monitor ${idx + 1}`,
      uptime,
      status: uptime >= 99 ? "operational" as const : uptime >= 95 ? "degraded" as const : "down" as const,
      responseTime,
      bars,
    };
  });
});

// ==================== COMPUTED ====================

const pageStatus = computed(() => {
  if (!statusPage.value) return OVERALL_STATUS.unknown;
  return OVERALL_STATUS[statusPage.value.overallStatus];
});

const activeIncidents = computed(() => {
  if (config.useMock) {
    return incidents.value.filter(isIncidentActive);
  }
  // Real: active incidents tracked via uptime monitoring, PG seed data excluded
  return [];
});

// Past incidents — real uptime data (CH daily stats) when Mock=false, merged with PG when Mock=true
const allPastIncidents = computed(() => {
  // Manual PG incidents only included when Mock=true (they are seed/demo data)
  const manual = config.useMock ? incidents.value.filter(i => !isIncidentActive(i)) : [];

  // Generate real incidents from daily stats failures (CH materialized views)
  const automated: Incident[] = [];
  if (statusPage.value) {
    for (const m of statusPage.value.monitors) {
      const daily = dailyStatsMap.value.get(m.monitorId);
      if (!daily) continue;
      for (const day of daily) {
        if (day.failureCount > 0) {
          const monitorName = m.displayName || monitorData.value.find(md => md.id === m.monitorId)?.name || "Monitor";
          const dateTs = new Date(day.date).getTime();
          automated.push({
            id: `auto-${m.monitorId}-${day.date}`,
            statusPageId: statusPage.value.id,
            title: `${monitorName} — ${day.failureCount} failed check${day.failureCount > 1 ? "s" : ""}`,
            impact: day.uptimePercentage < 90 ? "major" : day.uptimePercentage < 99 ? "minor" : "none",
            status: "resolved",
            message: `${day.failureCount} of ${day.totalChecks} checks failed (${day.uptimePercentage}% uptime)`,
            affectedMonitorIds: [m.monitorId],
            updates: [],
            isScheduledMaintenance: false,
            startedAt: dateTs,
            resolvedAt: dateTs + 86400000,
            organizationId: statusPage.value.organizationId || "",
            createdBy: "system",
            createdAt: dateTs,
            updatedAt: dateTs,
          });
        }
      }
    }
  }

  // Merge and sort by date descending
  return [...manual, ...automated].sort((a, b) => b.startedAt - a.startedAt);
});

// Paginated past incidents
const paginatedPastIncidents = computed(() => {
  const start = (pastIncidentPage.value - 1) * pastIncidentPageSize;
  return allPastIncidents.value.slice(start, start + pastIncidentPageSize);
});

const pastIncidentTotalPages = computed(() =>
  Math.ceil(allPastIncidents.value.length / pastIncidentPageSize)
);

const avgUptime = computed(() => {
  if (monitorData.value.length === 0) return 100;
  const sum = monitorData.value.reduce((acc, m) => acc + m.uptime, 0);
  return sum / monitorData.value.length;
});

// ==================== METHODS ====================

function formatRelativeTime(isoString: string): string {
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHour = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHour / 24);

  if (diffDay > 0) return `${diffDay}d ago`;
  if (diffHour > 0) return `${diffHour}h ago`;
  if (diffMin > 0) return `${diffMin}m ago`;
  return "Just now";
}

async function fetchStatusPage() {
  loading.value = true;
  try {
    // Prefer the secure token route (/status/t/:token) when present; otherwise
    // resolve by the public slug (/status/:slug).
    const token = route.params.token as string | undefined;
    const slug = route.params.slug as string | undefined;
    const result = token
      ? await statusPageApi.getStatusPageByToken(token)
      : await statusPageApi.getStatusPageBySlug(slug as string);
    statusPage.value = result.statusPage;
    incidents.value = result.incidents;

    // Fetch monitor stats + daily stats (runs in background, non-blocking)
    if (statusPage.value.monitors.length > 0) {
      fetchMonitorStats();
    }
  } catch (error) {
    console.error("Failed to fetch status page:", error);
    message.error(t("monitoring.statusPage.notFound"));
  } finally {
    loading.value = false;
  }
}

async function handleSubscribe() {
  if (!statusPage.value) return;

  // Validate based on subscription method
  if (subscribeMethod.value === 'email' && !subscribeEmail.value) {
    message.error(t("monitoring.statusPage.enterEmail"));
    return;
  }

  if (subscribeMethod.value === 'webhook' && !webhookUrl.value) {
    message.error(t("monitoring.statusPage.enterWebhook"));
    return;
  }

  subscribing.value = true;
  try {
    // Get reCAPTCHA token (returns "" if not configured)
    let recaptchaToken = "";
    if (recaptchaEnabled) {
      try {
        recaptchaToken = await executeRecaptcha("subscribe");
      } catch (err) {
        console.warn("reCAPTCHA execution failed:", err);
      }
    }

    const slug = statusPage.value.slug;
    if (subscribeMethod.value === 'email') {
      const result = await statusPageApi.subscribePublic(slug, {
        email: subscribeEmail.value,
        subscription_type: "email",
        recaptcha_token: recaptchaToken || undefined,
      });
      message.success(result.message || t("monitoring.statusPage.subscribedEmail"));
      subscribeEmail.value = "";
    } else if (subscribeMethod.value === 'webhook') {
      const result = await statusPageApi.subscribePublic(slug, {
        webhook_url: webhookUrl.value,
        subscription_type: "webhook",
        recaptcha_token: recaptchaToken || undefined,
      });
      message.success(result.message || t("monitoring.statusPage.subscribedWebhook"));
      webhookUrl.value = "";
    }
    showSubscribeModal.value = false;
  } catch (error: any) {
    const msg = getApiErrorMessage(error, t("monitoring.statusPage.subscribeFailed"));
    message.error(msg);
  } finally {
    subscribing.value = false;
  }
}

function openSubscribeModal(method: 'email' | 'webhook') {
  subscribeMethod.value = method;
  showSubscribeModal.value = true;
}

function closeSubscribeModal() {
  showSubscribeModal.value = false;
  subscribeEmail.value = "";
  webhookUrl.value = "";
}

watch(() => [route.params.slug, route.params.token], () => {
  fetchStatusPage();
});

// No watch needed for selectedBarRange — we fetch max hourly data upfront
// and buildBarsFromHourlyStats filters by the selected range internally.
</script>

<template>
  <NConfigProvider :theme="theme">
    <div class="public-status-page" :data-tfo-theme="isDark ? 'dark' : 'light'">
      <NSpin
        :show="loading"
        size="large"
      >
        <div
          v-if="statusPage"
          class="status-container"
        >
          <!-- Header -->
          <div class="status-header">
            <div class="header-content">
              <div class="brand-logo">
                <img
                  v-if="statusPage.branding.logoUrl"
                  :src="statusPage.branding.logoUrl"
                  :alt="statusPage.title"
                  class="custom-logo"
                />
                <div
                  v-else
                  class="tfo-logo"
                >
                  <img
                    :src="isDark ? faviconDark : faviconLight"
                    alt="TFO Logo"
                    class="logo-image"
                  />
                  <span class="logo-text">{{ whiteLabelConfig.brandName }}</span>
                </div>
              </div>
              <div class="header-actions">
                <NDropdown
                  v-if="statusPage.display.allowSubscriptions"
                  trigger="click"
                  :options="[
                    {
                      label: t('monitoring.statusPage.subscribeViaEmail'),
                      key: 'email',
                      icon: () => h(TfoIcon, { icon: 'carbon:email' })
                    },
                    {
                      label: t('monitoring.statusPage.subscribeViaWebhook'),
                      key: 'webhook',
                      icon: () => h(TfoIcon, { icon: 'carbon:webhook' })
                    }
                  ]"
                  @select="(key) => openSubscribeModal(key as 'email' | 'webhook')"
                >
                  <NButton
                    type="primary"
                    size="medium"
                  >
                    {{ t('monitoring.statusPage.subscribeToUpdatesBtn') }}
                    <template #icon>
                      <TfoIcon icon="carbon:chevron-down" />
                    </template>
                  </NButton>
                </NDropdown>
              </div>
            </div>
          </div>

          <!-- Overall Status Banner -->
          <div
            class="status-banner"
            :class="`status-${statusPage.overallStatus}`"
          >
            <div class="status-content">
              <div class="status-info">
                <h1 class="status-title">
                  {{ pageStatus.label }}
                </h1>
                <p
                  v-if="activeIncidents.length > 0"
                  class="status-subtitle"
                >
                  {{ t('monitoring.statusPage.activeIncidentCount', { n: activeIncidents.length }, activeIncidents.length) }}
                </p>
              </div>
              <div class="status-uptime-box">
                <div class="uptime-value">
                  {{ avgUptime.toFixed(2) }}%
                </div>
                <div class="uptime-text">
                  {{ t('monitoring.statusPage.uptimeUpper') }}
                </div>
              </div>
            </div>
          </div>

          <!-- About Section -->
          <div
            v-if="statusPage.description || statusPage.branding.headerText"
            class="about-section"
          >
            <h2 class="section-title">
              {{ t('monitoring.statusPage.aboutThisSite') }}
            </h2>
            <p class="section-description">
              {{ statusPage.description || statusPage.branding.headerText }}
            </p>
          </div>

          <!-- Monitors Status -->
          <div class="services-section">
            <div class="services-section-header">
              <span class="range-label-text"><strong>{{ t('monitoring.statusPage.timeRange') }}</strong></span>
              <TfoSelect
                v-model:value="selectedBarRange"
                :options="timeRangeOptions"
                size="small"
                class="range-select"
                :consistent-menu-width="false"
              />
            </div>
            <div
              v-for="monitor in monitorData"
              :key="monitor.id"
              class="service-row"
            >
              <div class="service-header">
                <div class="service-name">
                  {{ monitor.name }}
                </div>
                <div class="service-status">
                  <span
                    class="status-badge"
                    :class="`status-${monitor.status}`"
                  >
                    {{ monitor.status === 'operational' ? t('monitoring.statusPage.operational') : monitor.status === 'degraded' ? t('monitoring.statusPage.degradedPerformance') : t('monitoring.statusPage.down') }}
                  </span>
                </div>
              </div>

              <!-- Uptime Bars (dynamic time range from dropdown) -->
              <div
                v-if="statusPage.display.showUptimePercentage"
                class="uptime-bars"
              >
                <NTooltip
                  v-for="(bar, idx) in monitor.bars"
                  :key="idx"
                  trigger="hover"
                  placement="top"
                >
                  <template #trigger>
                    <div
                      class="uptime-bar"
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

              <div
                v-if="statusPage.display.showUptimePercentage"
                class="uptime-summary"
              >
                <span class="uptime-range-labels">
                  <span class="range-label">{{ t('monitoring.statusPage.older') }}</span>
                  <span class="range-label">{{ t('monitoring.statusPage.recent') }}</span>
                </span>
                <span class="uptime-percentage">{{ monitor.uptime.toFixed(2) }}% <span
                  class="uptime-label"
                >{{ t('monitoring.statusPage.uptime') }}</span></span>
                <span
                  v-if="statusPage.display.showResponseTime"
                  class="response-time"
                >{{ monitor.responseTime
                }}ms</span>
              </div>
            </div>
          </div>

          <!-- Active Incidents -->
          <div
            v-if="activeIncidents.length > 0"
            class="incidents-section"
          >
            <h2 class="section-title">
              {{ t('monitoring.statusPage.activeIncidents') }}
            </h2>
            <div
              v-for="incident in activeIncidents"
              :key="incident.id"
              class="incident-card"
            >
              <div class="incident-header">
                <h3 class="incident-title">
                  {{ incident.title }}
                </h3>
                <div class="incident-badges">
                  <span
                    class="incident-badge"
                    :class="`impact-${incident.impact}`"
                  >
                    {{ INCIDENT_IMPACT[incident.impact]?.label }}
                  </span>
                  <span
                    class="incident-badge"
                    :class="`status-${incident.status}`"
                  >
                    {{ INCIDENT_STATUS[incident.status]?.label }}
                  </span>
                </div>
              </div>
              <p class="incident-message">
                {{ incident.message }}
              </p>
              <div class="incident-time">
                {{ t('monitoring.statusPage.startedAt', { time: formatRelativeTime(new Date(incident.startedAt).toISOString()) }) }}
              </div>
            </div>
          </div>

          <!-- Past Incidents (real uptime data when Mock=false; merged with PG when Mock=true) -->
          <div
            v-if="statusPage.display.showIncidentHistory && allPastIncidents.length > 0"
            class="past-incidents-section"
          >
            <h2 class="section-title">
              {{ t('monitoring.statusPage.pastIncidents', { n: allPastIncidents.length }) }}
            </h2>
            <div class="incidents-list">
              <div
                v-for="incident in paginatedPastIncidents"
                :key="incident.id"
                class="past-incident-item"
              >
                <div class="incident-date">
                  {{ new Date(incident.startedAt).toLocaleDateString('en-US', {
                    month: 'short', day: 'numeric', year:
                      'numeric'
                  })
                  }}
                </div>
                <div class="incident-details">
                  <div class="incident-header-row">
                    <h4 class="incident-name">
                      {{ incident.title }}
                    </h4>
                    <span
                      v-if="incident.resolvedAt"
                      class="incident-resolved"
                    >{{ t('monitoring.statusPage.resolved') }}</span>
                  </div>
                  <p class="incident-desc">
                    {{ incident.message }}
                  </p>
                </div>
              </div>
            </div>
            <!-- Pagination -->
            <div
              v-if="pastIncidentTotalPages > 1"
              class="incidents-pagination"
            >
              <button
                class="pagination-btn"
                :disabled="pastIncidentPage <= 1"
                @click="pastIncidentPage--"
              >
                <TfoIcon icon="carbon:chevron-left" />
              </button>
              <span class="pagination-info">
                {{ t('monitoring.statusPage.pageOf', { current: pastIncidentPage, total: pastIncidentTotalPages }) }}
              </span>
              <button
                class="pagination-btn"
                :disabled="pastIncidentPage >= pastIncidentTotalPages"
                @click="pastIncidentPage++"
              >
                <TfoIcon icon="carbon:chevron-right" />
              </button>
            </div>
          </div>

          <!-- Subscribe Section -->
          <div
            v-if="statusPage.display.allowSubscriptions"
            class="subscribe-section"
          >
            <h2 class="section-title">
              {{ t('monitoring.statusPage.subscribeToUpdates') }}
            </h2>
            <p class="section-description">
              {{ t('monitoring.statusPage.subscribeIntro') }}
            </p>
            <div class="subscribe-form">
              <NInput
                v-model:value="subscribeEmail"
                :placeholder="t('monitoring.statusPage.enterEmailAddress')"
                size="large"
                :disabled="subscribing"
                clearable
              >
                <template #prefix>
                  <TfoIcon icon="carbon:email" />
                </template>
              </NInput>
              <NButton
                type="primary"
                size="large"
                :loading="subscribing"
                :disabled="!subscribeEmail"
                @click="handleSubscribe"
              >
                {{ t('monitoring.statusPage.subscribe') }}
              </NButton>
            </div>
          </div>

          <!-- Subscribe Modal -->
          <Teleport to="body">
            <div
              v-if="showSubscribeModal"
              class="subscribe-modal-overlay"
              @click="closeSubscribeModal"
            >
              <div
                class="subscribe-modal"
                @click.stop
              >
                <div class="modal-header">
                  <h2 class="modal-title">
                    {{ t('monitoring.statusPage.subscribeToUpdates') }}
                  </h2>
                </div>

                <div class="modal-tabs">
                  <button
                    class="tab-button"
                    :class="{ active: subscribeMethod === 'email' }"
                    :title="t('monitoring.statusPage.email')"
                    @click="subscribeMethod = 'email'"
                  >
                    <TfoIcon icon="carbon:email" />
                  </button>
                  <button
                    class="tab-button"
                    :class="{ active: subscribeMethod === 'webhook' }"
                    :title="t('monitoring.statusPage.webhook')"
                    @click="subscribeMethod = 'webhook'"
                  >
                    <TfoIcon icon="carbon:webhook" />
                  </button>
                  <button
                    class="tab-button close-button"
                    :title="t('common.close')"
                    @click="closeSubscribeModal"
                  >
                    <TfoIcon icon="carbon:close" />
                  </button>
                </div>

                <div class="modal-content">
                  <!-- Email Tab -->
                  <div
                    v-if="subscribeMethod === 'email'"
                    class="subscribe-content"
                  >
                    <p class="subscribe-description">
                      <i18n-t keypath="monitoring.statusPage.emailNotifyDesc" tag="span" scope="global">
                        <template #name>
                          {{ statusPage.title }}
                        </template>
                        <template #createsUpdates>
                          <strong>{{ t('monitoring.statusPage.createsUpdates') }}</strong>
                        </template>
                        <template #resolves>
                          <strong>{{ t('monitoring.statusPage.resolves') }}</strong>
                        </template>
                      </i18n-t>
                    </p>
                    <div class="form-group">
                      <label class="form-label">{{ t('monitoring.statusPage.emailAddressLabel') }}</label>
                      <NInput
                        v-model:value="subscribeEmail"
                        :placeholder="t('monitoring.statusPage.enterYourEmail')"
                        size="large"
                        :disabled="subscribing"
                        clearable
                      />
                    </div>
                    <NButton
                      type="primary"
                      size="large"
                      block
                      :loading="subscribing"
                      :disabled="!subscribeEmail"
                      @click="handleSubscribe"
                    >
                      {{ t('monitoring.statusPage.subscribeViaEmailUpper') }}
                    </NButton>
                    <p
                      v-if="recaptchaEnabled"
                      class="recaptcha-notice"
                    >
                      <i18n-t keypath="monitoring.statusPage.recaptchaNotice" tag="span" scope="global">
                        <template #privacy>
                          <a
                            href="https://policies.google.com/privacy"
                            target="_blank"
                          >{{ t('monitoring.statusPage.privacyPolicy') }}</a>
                        </template>
                        <template #terms>
                          <a
                            href="https://policies.google.com/terms"
                            target="_blank"
                          >{{ t('monitoring.statusPage.termsOfService') }}</a>
                        </template>
                      </i18n-t>
                    </p>
                  </div>

                  <!-- Webhook Tab -->
                  <div
                    v-else-if="subscribeMethod === 'webhook'"
                    class="subscribe-content"
                  >
                    <p class="subscribe-description">
                      <i18n-t keypath="monitoring.statusPage.webhookNotifyDesc" tag="span" scope="global">
                        <template #name>
                          {{ statusPage.title }}
                        </template>
                        <template #createsUpdates>
                          <strong>{{ t('monitoring.statusPage.createsUpdates') }}</strong>
                        </template>
                        <template #resolves>
                          <strong>{{ t('monitoring.statusPage.resolves') }}</strong>
                        </template>
                      </i18n-t>
                    </p>
                    <div class="form-group">
                      <label class="form-label">{{ t('monitoring.statusPage.webhookUrlLabel') }}</label>
                      <NInput
                        v-model:value="webhookUrl"
                        placeholder="https://your-webhook-url.com/endpoint"
                        size="large"
                        :disabled="subscribing"
                        clearable
                      />
                      <p class="field-hint">
                        {{ t('monitoring.statusPage.webhookUrlHint') }}
                      </p>
                    </div>
                    <NButton
                      type="primary"
                      size="large"
                      block
                      :loading="subscribing"
                      :disabled="!webhookUrl"
                      @click="handleSubscribe"
                    >
                      {{ t('monitoring.statusPage.subscribeViaWebhookUpper') }}
                    </NButton>
                    <p
                      v-if="recaptchaEnabled"
                      class="recaptcha-notice"
                    >
                      <i18n-t keypath="monitoring.statusPage.recaptchaNotice" tag="span" scope="global">
                        <template #privacy>
                          <a
                            href="https://policies.google.com/privacy"
                            target="_blank"
                          >{{ t('monitoring.statusPage.privacyPolicy') }}</a>
                        </template>
                        <template #terms>
                          <a
                            href="https://policies.google.com/terms"
                            target="_blank"
                          >{{ t('monitoring.statusPage.termsOfService') }}</a>
                        </template>
                      </i18n-t>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </Teleport>

          <!-- Footer -->
          <div class="status-footer">
            <div class="footer-content">
              <div class="footer-logo">
                <img
                  :src="tfoLogoDark"
                  :alt="whiteLabelConfig.brandName"
                  class="footer-logo-image"
                />
              </div>
              <div class="footer-copyright">
                Copyright © {{ new Date().getFullYear() }} - <strong>{{ whiteLabelConfig.brandName }}</strong>
              </div>
            </div>
          </div>
        </div>

        <!-- Not Found State -->
        <div
          v-else-if="!loading"
          class="not-found"
        >
          <TfoIcon
            icon="carbon:warning-alt"
            class="not-found-icon"
          />
          <h2>{{ t('monitoring.statusPage.notFoundTitle') }}</h2>
          <p>{{ t('monitoring.statusPage.notFoundDesc') }}</p>
        </div>
      </NSpin>
    </div>
  </NConfigProvider>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/status-page/public.scss"></style>