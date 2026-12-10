<script setup lang="ts">
import { ref, onMounted, computed, h } from 'vue';
import { useI18n } from 'vue-i18n';
import { useMessage, useDialog } from 'naive-ui';
import type { DataTableColumn } from 'naive-ui';
import type { EChartsOption } from 'echarts';
import { getOSInfo } from '@/utils/osIcons';
import { sessionsApi, type Session } from '@/api/sessions';
import {
  TfoStatCard,
  TfoDataTable,
  TfoFilterSection,
  TfoSectionCard,
  TfoSelect,
  TfoBadge,
  TfoButton,
  createActionColumn,
  timeCell,
} from '@/platform';
import TfoChartPanel from '@/platform/components/charts/TfoChartPanel.vue';
import TfoPageHeader from '@/platform/components/layout/TfoPageHeader.vue';
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import { getApiErrorMessage } from '@/utils/api-error';

const { t } = useI18n();
const message = useMessage();
const dialog = useDialog();

// State
const sessions = ref<Session[]>([]);
const isLoading = ref(true);
const isRevoking = ref<string | null>(null);

onMounted(async () => {
  try {
    const result = await sessionsApi.listSessions();
    sessions.value = result.sessions;
  } catch {
    message.error(t('account.sessions.messages.loadFailed'));
  } finally {
    isLoading.value = false;
  }
});

const currentSession = computed(() => sessions.value.find(s => s.isCurrent));
const otherSessions = computed(() => sessions.value.filter(s => !s.isCurrent));

// Stat panel
const totalSessions = computed(() => sessions.value.length);
const activeTodayCount = computed(() => {
  const oneDayAgo = Date.now() - 86400000;
  return sessions.value.filter(s => new Date(s.lastActivityAt).getTime() > oneDayAgo).length;
});
const activeThisWeekCount = computed(() => {
  const oneWeekAgo = Date.now() - 7 * 86400000;
  return sessions.value.filter(s => new Date(s.lastActivityAt).getTime() > oneWeekAgo).length;
});

// ── Filters (TfoFilterSection) ────────────────────────────────────────────────
const browserFilter = ref<string>('all');
const osFilter = ref<string>('all');

const browserOptions = computed(() => [
  { label: t('account.sessions.filter.allBrowsers'), value: 'all' },
  ...Array.from(new Set(otherSessions.value.map(s => s.browser).filter(Boolean)))
    .map(b => ({ label: b, value: b })),
]);
const osOptions = computed(() => [
  { label: t('account.sessions.filter.allOs'), value: 'all' },
  ...Array.from(new Set(otherSessions.value.map(s => s.os).filter(Boolean)))
    .map(o => ({ label: o, value: o })),
]);

const filteredOtherSessions = computed(() =>
  otherSessions.value.filter(s =>
    (browserFilter.value === 'all' || s.browser === browserFilter.value) &&
    (osFilter.value === 'all' || s.os === osFilter.value),
  ),
);

// ── Distribution graph (BarChart after filter): sessions by browser ───────────
const sessionsByBrowserOption = computed<EChartsOption>(() => {
  const counts = new Map<string, number>();
  for (const s of sessions.value) {
    const b = s.browser || t('account.sessions.unknown');
    counts.set(b, (counts.get(b) ?? 0) + 1);
  }
  const cats = [...counts.keys()];
  return {
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' }, confine: true },
    xAxis: { type: 'category', data: cats, axisLabel: { fontSize: 11 } },
    yAxis: { type: 'value', minInterval: 1 },
    series: [
      {
        name: t('account.sessions.chart.series'),
        type: 'bar',
        data: cats.map((c) => counts.get(c)!),
        itemStyle: { color: '#3b82f6' },
      },
    ],
  };
});

// ── DataTable columns ─────────────────────────────────────────────────────────
const sessionColumns = computed<Array<DataTableColumn<Session> & { subtitle?: string }>>(() => [
  {
    title: t('account.sessions.columns.device'),
    subtitle: t('account.sessions.columns.deviceSub'),
    key: 'deviceName',
    minWidth: 220,
    render: (row) => h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 } }, [
      h(TfoIcon, { icon: getDeviceIcon(row.deviceName), size: 26 }),
      h('span', { style: { fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } },
        row.deviceName || t('account.sessions.unknownDevice')),
    ]),
  },
  {
    title: t('account.sessions.columns.platform'),
    subtitle: t('account.sessions.columns.platformSub'),
    key: 'browser',
    width: 210,
    render: (row) => h('div', { style: { display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px' } }, [
      h(TfoIcon, { icon: getBrowserIcon(row.browser), size: 16 }),
      h('span', null, row.browser),
      h(TfoIcon, { icon: getOSIcon(row.os), size: 16 }),
      h('span', { style: { opacity: 0.7 } }, row.os),
    ]),
  },
  {
    title: t('account.sessions.meta.location'),
    subtitle: t('account.sessions.columns.locationSub'),
    key: 'location',
    width: 170,
    ellipsis: { tooltip: true },
    render: (row) => row.location || t('account.sessions.meta.locationUnavailable'),
  },
  {
    title: t('account.sessions.meta.ipAddress'),
    subtitle: t('account.sessions.columns.ipSub'),
    key: 'ipAddress',
    width: 150,
    render: (row) => h('span', { style: { fontFamily: 'var(--font-mono, monospace)', fontSize: '12px' } },
      formatIpAddress(row.ipAddress)),
  },
  {
    title: t('account.sessions.columns.lastActivity'),
    subtitle: t('account.sessions.columns.lastActivitySub'),
    key: 'lastActivityAt',
    width: 180,
    ellipsis: { tooltip: true },
    render: (row) => timeCell(row.lastActivityAt),
  },
  {
    title: t('account.sessions.meta.signedIn'),
    subtitle: t('account.sessions.columns.signedInSub'),
    key: 'createdAt',
    width: 180,
    ellipsis: { tooltip: true },
    render: (row) => timeCell(row.createdAt),
  },
  createActionColumn<Session>(
    [{ key: 'revoke', icon: 'carbon:trash-can', label: t('account.sessions.revoke'), danger: true }],
    (_key, row) => handleRevokeSession(row),
  ),
]);

const sessionScrollX = 220 + 210 + 170 + 150 + 180 + 180 + 90;

function getDeviceIcon(device: string | null): string {
  const lower = (device ?? '').toLowerCase();
  if (lower.includes('iphone') || lower.includes('android')) return 'carbon:phone';
  if (lower.includes('ipad') || lower.includes('tablet')) return 'carbon:tablet';
  if (lower.includes('macbook') || lower.includes('laptop')) return 'carbon:laptop';
  if (lower.includes('windows')) return 'logos:microsoft-windows-icon';
  return 'carbon:desktop';
}

function getOSIcon(os: string): string {
  return getOSInfo(os).icon;
}

function getBrowserIcon(browser: string): string {
  const lower = browser.toLowerCase();
  if (lower.includes('chrome')) return 'logos:chrome';
  if (lower.includes('firefox')) return 'logos:firefox';
  if (lower.includes('safari')) return 'logos:safari';
  if (lower.includes('edge')) return 'logos:microsoft-edge';
  return 'carbon:browser';
}

function formatIpAddress(ip: string): string {
  if (!ip) return t('account.sessions.unknown');
  if (ip === '::1' || ip === '127.0.0.1') return t('account.sessions.localhost');
  return ip;
}

function formatDate(ts: string | Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ts));
}

async function handleRevokeSession(session: Session) {
  dialog.warning({
    title: t('account.sessions.revokeDialog.title'),
    content: t('account.sessions.revokeDialog.content', {
      device: session.deviceName ?? t('account.sessions.thisDevice'),
    }),
    positiveText: t('account.sessions.revokeDialog.confirm'),
    negativeText: t('common.cancel'),
    onPositiveClick: async () => {
      isRevoking.value = session.id;
      try {
        await sessionsApi.revokeSession(session.id);
        sessions.value = sessions.value.filter(s => s.id !== session.id);
        message.success(t('account.sessions.messages.revoked'));
      } catch (err: unknown) {
    message.error(getApiErrorMessage(err, t('account.sessions.messages.revokeFailed')));
      } finally {
        isRevoking.value = null;
      }
    },
  });
}

async function handleRevokeAllOther() {
  dialog.warning({
    title: t('account.sessions.revokeAllDialog.title'),
    content: t('account.sessions.revokeAllDialog.content'),
    positiveText: t('account.sessions.revokeAllDialog.confirm'),
    negativeText: t('common.cancel'),
    onPositiveClick: async () => {
      isLoading.value = true;
      try {
        await sessionsApi.revokeAllSessions();
        sessions.value = sessions.value.filter(s => s.isCurrent);
        message.success(t('account.sessions.messages.allRevoked'));
      } catch (err: unknown) {
    message.error(getApiErrorMessage(err, t('account.sessions.messages.revokeAllFailed')));
      } finally {
        isLoading.value = false;
      }
    },
  });
}
</script>

<template>
  <div class="page account-sessions-page">
    <TfoPageHeader
      :title="t('account.sessions.title')"
      :subtitle="t('account.sessions.subtitle')"
      icon="time"
    >
      <template #actions>
        <TfoButton
          v-if="otherSessions.length > 0"
          variant="danger"
          @click="handleRevokeAllOther"
        >
          <template #icon-left>
            <TfoIcon icon="logout" />
          </template>
          {{ t('account.sessions.revokeAllOther') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <!-- Stat Panel -->
    <div class="grid grid--stats">
      <TfoStatCard
        :label="t('account.sessions.title')"
        :value="totalSessions"
        icon="carbon:devices"
        accent="info"
      />
      <TfoStatCard
        label="Active Today"
        :value="activeTodayCount"
        icon="carbon:calendar"
        accent="success"
      />
      <TfoStatCard
        label="This Week"
        :value="activeThisWeekCount"
        icon="carbon:report"
        accent="primary"
      />
      <TfoStatCard
        label="Revoked"
        :value="0"
        icon="carbon:close-outline"
        accent="default"
      />
    </div>

    <!-- Filter (TfoFilterSection) -->
    <TfoFilterSection
      :title="t('account.sessions.filter.title')"
      icon="filter"
    >
      <div class="filter-row">
        <div class="flex flex-col gap-1">
          <label class="text-xs opacity-70">{{ t('account.sessions.filter.browser') }}</label>
          <TfoSelect
            v-model:value="browserFilter"
            :options="browserOptions"
            size="medium"
          />
        </div>
        <div class="flex flex-col gap-1">
          <label class="text-xs opacity-70">{{ t('account.sessions.filter.os') }}</label>
          <TfoSelect
            v-model:value="osFilter"
            :options="osOptions"
            size="medium"
          />
        </div>
      </div>
    </TfoFilterSection>

    <!-- Distribution graph (BarChart) — AFTER filter, BEFORE table -->
    <TfoSectionCard
      :title="t('account.sessions.chart.title')"
      icon="carbon:chart-bar"
    >
      <TfoChartPanel
        widget-id="SES10001"
        signal="events"
        icon="chart-bar"
        unit="sessions"
        chart-type="bar"
        :title="t('account.sessions.chart.title')"
        :subtitle="t('account.sessions.chart.subtitle')"
        :description="t('account.sessions.chart.subtitle')"
        :option="sessionsByBrowserOption"
        :loading="isLoading"
        show-query-bar
        :query-collapsed="true"
      />
    </TfoSectionCard>

    <div class="settings-container">
      <!-- Active Sessions (full-width) -->
      <n-card class="settings-card colorful-card">
        <template #header>
          <div class="card-header-content">
            <div
              class="header-icon-wrapper"
              style="background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)"
            >
              <TfoIcon
                icon="carbon:time"
                :width="20"
                :height="20"
              />
            </div>
            <div class="header-text">
              <div class="header-title">
                {{ t('account.sessions.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('account.sessions.subtitle') }}
              </div>
            </div>
            <div class="header-actions">
              <TfoBadge variant="info">
                {{ totalSessions }}
              </TfoBadge>
            </div>
          </div>
        </template>
        <div class="sessions-card-content">
          <n-spin :show="isLoading">
            <!-- Current Session -->
            <div
              v-if="currentSession"
              class="current-session-block"
            >
              <div class="flex items-center justify-between gap-3 flex-wrap">
                <div class="flex items-center gap-3">
                  <div
                    class="flex items-center justify-center w-12 h-12 rounded-full"
                    style="background: var(--tfo-success, #22c55e); color: white;"
                  >
                    <TfoIcon
                      icon="carbon:checkmark-filled"
                      :size="24"
                    />
                  </div>
                  <div class="flex flex-col">
                    <span class="font-semibold">{{ t('account.sessions.current.title') }}</span>
                    <span class="text-sm opacity-70">{{ t('account.sessions.current.subtitle') }}</span>
                  </div>
                </div>
                <n-tag
                  type="success"
                  size="medium"
                  :bordered="false"
                >
                  <template #icon>
                    <TfoIcon icon="carbon:dot-mark" />
                  </template>
                  {{ t('account.sessions.current.activeNow') }}
                </n-tag>
              </div>

              <div class="flex items-center gap-3 flex-wrap">
                <TfoIcon
                  :icon="getDeviceIcon(currentSession.deviceName)"
                  :size="40"
                />
                <div class="flex flex-col">
                  <span class="font-medium">{{ currentSession.deviceName || t('account.sessions.thisDeviceName') }}</span>
                  <span class="text-sm opacity-70 flex items-center gap-1">
                    <TfoIcon
                      :icon="getBrowserIcon(currentSession.browser)"
                      :size="16"
                    />
                    {{ currentSession.browser }}
                    <TfoIcon
                      :icon="getOSIcon(currentSession.os)"
                      :size="16"
                    />
                    {{ currentSession.os }}
                  </span>
                </div>
              </div>

              <div class="grid grid--3">
                <div class="flex items-center gap-2 text-sm">
                  <TfoIcon
                    icon="carbon:location"
                    :size="16"
                  />
                  <div class="flex flex-col">
                    <span class="opacity-60 text-xs">{{ t('account.sessions.meta.location') }}</span>
                    <span>{{ currentSession.location || t('account.sessions.meta.locationUnavailable') }}</span>
                  </div>
                </div>
                <div class="flex items-center gap-2 text-sm">
                  <TfoIcon
                    icon="carbon:network-3"
                    :size="16"
                  />
                  <div class="flex flex-col">
                    <span class="opacity-60 text-xs">{{ t('account.sessions.meta.ipAddress') }}</span>
                    <span class="font-mono">{{ formatIpAddress(currentSession.ipAddress) }}</span>
                  </div>
                </div>
                <div class="flex items-center gap-2 text-sm">
                  <TfoIcon
                    icon="calendar"
                    :size="16"
                  />
                  <div class="flex flex-col">
                    <span class="opacity-60 text-xs">{{ t('account.sessions.meta.signedIn') }}</span>
                    <span>{{ formatDate(currentSession.createdAt) }}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Other Sessions — TfoDataTable -->
            <TfoDataTable
              :title="t('account.sessions.other.title')"
              :subtitle="t('account.sessions.table.subtitle')"
              icon="carbon:devices"
              :columns="sessionColumns"
              :data="filteredOtherSessions"
              :row-key="(row: Session) => row.id"
              :scroll-x="sessionScrollX"
              size="small"
              show-count
              :count-label="t('account.sessions.table.count')"
              searchable
              :search-placeholder="t('account.sessions.filter.searchPlaceholder')"
              exportable
              export-filename="active-sessions"
              :loading="isLoading"
            />
          </n-spin>
        </div>
      </n-card>

      <!-- Security Tips -->
      <n-card class="settings-card colorful-card">
        <template #header>
          <div class="card-header-content">
            <div
              class="header-icon-wrapper"
              style="background: linear-gradient(135deg, #f7971e 0%, #ffd200 100%)"
            >
              <TfoIcon
                icon="carbon:idea"
                :width="20"
                :height="20"
              />
            </div>
            <div class="header-text">
              <div class="header-title">
                {{ t('account.sessions.tips.title') }}
              </div>
              <div class="header-subtitle">
                {{ t('account.sessions.tips.subtitle') }}
              </div>
            </div>
          </div>
        </template>
        <div class="settings-section">
          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)"
            >
              <TfoIcon
                icon="carbon:checkmark-filled"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.sessions.tips.tip1') }}
              </div>
            </div>
          </div>
          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)"
            >
              <TfoIcon
                icon="carbon:checkmark-filled"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.sessions.tips.tip2') }}
              </div>
            </div>
          </div>
          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)"
            >
              <TfoIcon
                icon="carbon:checkmark-filled"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.sessions.tips.tip3') }}
              </div>
            </div>
          </div>
          <div class="setting-item colorful-item">
            <div
              class="setting-icon-box"
              style="background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)"
            >
              <TfoIcon
                icon="carbon:checkmark-filled"
                :width="24"
                :height="24"
              />
            </div>
            <div class="setting-info">
              <div class="setting-label">
                {{ t('account.sessions.tips.tip4') }}
              </div>
            </div>
          </div>
        </div>
      </n-card>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/account/sessions.scss"></style>
