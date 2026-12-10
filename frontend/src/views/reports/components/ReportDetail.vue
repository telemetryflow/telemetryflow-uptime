<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { useRoute, useRouter } from 'vue-router';
import { useMessage } from 'naive-ui';
import { ReportChartsSection, ReportTablesSection } from '@/components/report';
import { TfoStatCard, TfoSectionCard, TfoKeyValueColor } from '@/platform';
import type { ColorKeyValueRow } from '@/platform';
import { useReportsStore } from "@/store";
import { reportDetailUtils } from '@/composables/useReportDetail';
import type { ReportStatus } from '@/types/report';
import { REPORT_STATUS_LABELS } from '@/types/report';
import config from '@/config';
import { generateMockReportExecution } from '@/mocks/reports';
import reportsApi from '@/api/reports';
import { humanizeMetric } from '@/utils/format';
import { sanitizeFilename } from '@/utils/export';

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const reportsStore = useReportsStore();
const message = useMessage();

const loading = ref(true);

// Per-section collapse state (TfoSectionCard)
const sectionCollapsed = ref<Record<number, boolean>>({});

/**
 * Format a metric value — delegates to the app-wide UNIT-AWARE humanizer so
 * bytes → GB, ns/ms → duration, percent → "%", counts → separators. Strings
 * pass through untouched. Non-numeric / empty → "—".
 */
function fmtMetric(v: number | string, unit?: string): string {
  if (typeof v === 'string') return v;
  return humanizeMetric(v, unit);
}

/** Accent from the metric status (severity labels take priority). */
function metricAccent(metric: { label: string; status?: string }): 'success' | 'warning' | 'error' | 'primary' {
  const l = metric.label.toLowerCase();
  if (l === 'critical' || l === 'critical alerts') return 'error';
  if (l === 'warning' || l === 'warning alerts') return 'warning';
  if (metric.status === 'good') return 'success';
  if (metric.status === 'warning') return 'warning';
  if (metric.status === 'critical') return 'error';
  return 'primary';
}
const regenerating = ref(false);
const sendingEmail = ref(false);
const testingSmtp = ref(false);

const execution = computed(() => reportsStore.currentExecution);

const statusBadgeVariant: Record<ReportStatus, 'success' | 'info' | 'warning' | 'error'> = {
  completed: 'success',
  running: 'info',
  pending: 'warning',
  failed: 'error',
};

// Section icon map — same as ReportPreview (per-section-type icons)
const sectionIconMap: Record<string, string> = {
  overview: 'carbon:data-vis-1',
  uptime: 'carbon:activity',
  alerting: 'carbon:warning-alt',
  reliability: 'carbon:checkmark-outline',
  infrastructure: 'carbon:bare-metal-server',
  database: 'carbon:data-base',
  kubernetes: 'carbon:container-software',
};

const metaItems = computed<ColorKeyValueRow[]>(() => {
  const exec = execution.value;
  if (!exec) return [];
  return [
    { key: t('reports.detail.meta.periodStart'), value: formatDateTime(exec.periodStart), icon: 'carbon:calendar', iconColor: '#3b82f6', mono: true },
    { key: t('reports.detail.meta.periodEnd'), value: formatDateTime(exec.periodEnd), icon: 'carbon:calendar', iconColor: '#0ea5e9', mono: true },
    {
      key: t('reports.detail.meta.executionTime'),
      value: reportDetailUtils.formatExecutionTime(exec.executionTimeMs),
      icon: 'carbon:timer',
      iconColor: '#8b5cf6',
    },
    {
      key: t('reports.detail.meta.triggeredBy'),
      value: exec.triggeredBy === 'manual' ? t('reports.detail.triggeredBy.manual') : t('reports.detail.triggeredBy.scheduler'),
      icon: 'carbon:user',
      iconColor: '#22c55e',
    },
  ];
});

function isSectionEmpty(section: {
  metrics?: unknown[];
  charts?: unknown[];
  tables?: unknown[];
}): boolean {
  return (
    (!section.metrics || section.metrics.length === 0) &&
    (!section.charts || section.charts.length === 0) &&
    (!section.tables || section.tables.length === 0)
  );
}

function goBack() {
  router.push('/reports');
}

function formatDateTime(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

async function handleRegenerate() {
  if (!execution.value?.reportDefinitionId || regenerating.value) return;
  regenerating.value = true;
  try {
    // Real data: backend generates from ClickHouse ingestion (TELEMETRYFLOW_USE_MOCK=false)
    const newExec = await reportsStore.generateReport(execution.value.reportDefinitionId);
    reportsStore.currentExecution = newExec;
    router.replace(`/reports/${newExec.id}`);
  } catch (e: any) {
    message.error(e?.message || t('reports.detail.messages.regenerateFailed'));
  } finally {
    regenerating.value = false;
  }
}

async function handleSendEmail() {
  if (!execution.value?.reportDefinitionId || sendingEmail.value) return;
  sendingEmail.value = true;
  try {
    if (config.useMock) {
      await new Promise(r => setTimeout(r, 600));
      message.success(t('reports.detail.messages.emailMock'));
      return;
    }
    // Real: trigger send-email endpoint — backend re-generates + sends via SMTP
    const result = await reportsApi.sendEmail(execution.value.reportDefinitionId);
    if (result.ok) {
      message.success(result.message || t('reports.detail.messages.emailSent'));
    } else {
      message.warning(result.message || t('reports.detail.messages.emailNonOk'));
    }
  } catch (e: any) {
    message.error(e?.message || t('reports.detail.messages.emailFailed'));
  } finally {
    sendingEmail.value = false;
  }
}

async function handleTestSmtp() {
  if (testingSmtp.value) return;
  testingSmtp.value = true;
  try {
    if (config.useMock) {
      await new Promise(r => setTimeout(r, 500));
      message.info(t('reports.detail.messages.smtpMock'));
      return;
    }
    const result = await reportsApi.testSmtp();
    if (result.ok) {
      message.success(result.message || t('reports.detail.messages.smtpOk'));
    } else {
      message.error(result.message || t('reports.detail.messages.smtpFailed'));
    }
  } catch (e: any) {
    message.error(e?.message || t('reports.detail.messages.smtpTestFailed'));
  } finally {
    testingSmtp.value = false;
  }
}

function handleExportJSON() {
  if (!execution.value?.result) return;
  const data = JSON.stringify(execution.value.result, null, 2);
  const blob = new Blob([data], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const safeName = sanitizeFilename(execution.value.reportName, 'report');
  link.download = `telemetryflow-report-${safeName}-${execution.value.id.slice(0, 8)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

onMounted(async () => {
  const id = route.params.id as string;

  if (config.useMock) {
    // Mock mode: use generated mock execution
    const mockExecution = generateMockReportExecution();
    reportsStore.currentExecution = mockExecution;
    loading.value = false;
    return;
  }

  // Real mode: fetch from backend (data from ClickHouse ingestion)
  if (id) {
    try {
      await reportsStore.fetchExecution(id);
    } catch {
      // Fetch error silently degrades; user sees empty state
    } finally {
      loading.value = false;
    }
  } else {
    loading.value = false;
  }
});
</script>

<template>
  <div class="reports-page">
    <TfoSpinner
      v-if="loading"
      size="large"
      :label="t('reports.detail.loading')"
    />

    <template v-else-if="execution">
      <TfoPageHeader
        :title="execution.reportName || t('reports.detail.title')"
        icon="carbon:report"
        :subtitle="t('reports.detail.subtitle')"
      >
        <template #actions>
          <TfoButton
            variant="ghost"
            size="sm"
            @click="goBack"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:arrow-left" />
            </template>
            {{ t('reports.detail.actions.back') }}
          </TfoButton>
          <TfoButton
            v-if="!config.useMock"
            variant="secondary"
            size="sm"
            :disabled="regenerating"
            @click="handleRegenerate"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:restart" />
            </template>
            {{ t('reports.detail.actions.regenerate') }}
          </TfoButton>
          <TfoButton
            v-if="execution.status === 'completed'"
            variant="secondary"
            size="sm"
            :disabled="sendingEmail"
            @click="handleSendEmail"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:email" />
            </template>
            {{ t('reports.detail.actions.sendEmail') }}
          </TfoButton>
          <TfoButton
            variant="secondary"
            size="sm"
            :disabled="testingSmtp"
            @click="handleTestSmtp"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:send-alt" />
            </template>
            {{ t('reports.detail.actions.testSmtp') }}
          </TfoButton>
          <TfoButton
            v-if="execution.status === 'completed' && execution.result"
            variant="primary"
            size="sm"
            @click="handleExportJSON"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:download" />
            </template>
            {{ t('reports.detail.actions.exportJson') }}
          </TfoButton>
        </template>
      </TfoPageHeader>

      <!-- Document Header Card (Preview style: title + badges in actions) -->
      <TfoCard :title="execution.reportName">
        <template #actions>
          <TfoBadge :variant="statusBadgeVariant[execution.status]">
            {{ REPORT_STATUS_LABELS[execution.status].label }}
          </TfoBadge>
          <TfoBadge variant="default">
            {{ reportDetailUtils.formatExecutionTime(execution.executionTimeMs) }}
          </TfoBadge>
          <TfoBadge
            v-if="execution.triggeredBy"
            variant="info"
          >
            {{ execution.triggeredBy === 'manual' ? t('reports.detail.triggeredBy.manual') : t('reports.detail.triggeredBy.scheduler') }}
          </TfoBadge>
        </template>
        <TfoKeyValueColor
          :title="t('reports.detail.meta.title')"
          icon="carbon:information"
          :rows="metaItems"
        />
      </TfoCard>

      <!-- Summary Highlight (Preview parity) -->
      <div
        v-if="execution.status === 'completed' && execution.summary"
        class="grid grid--2"
      >
        <TfoStatCard
          size="small"
          :label="execution.summary.highlightLabel"
          :value="fmtMetric(execution.summary.highlightValue, execution.summary.highlightUnit)"
          icon="carbon:meter"
          :accent="execution.summary.status === 'good' ? 'success' : execution.summary.status === 'warning' ? 'warning' : 'error'"
        />
        <TfoStatCard
          size="small"
          :label="t('reports.preview.metricsTracked')"
          :value="execution.summary.totalMetrics"
          icon="carbon:chart-line"
          format="number"
        />
      </div>

      <TfoSeverityBanner
        v-if="execution.status === 'failed'"
        severity="critical"
        :title="t('reports.detail.banners.failed.title')"
        :description="execution.error || t('reports.detail.banners.failed.description')"
      />
      <TfoSeverityBanner
        v-else-if="execution.status === 'running'"
        severity="info"
        :title="t('reports.detail.banners.running.title')"
        :description="t('reports.detail.banners.running.description')"
      />
      <TfoSeverityBanner
        v-else-if="execution.status === 'pending'"
        severity="warning"
        :title="t('reports.detail.banners.pending.title')"
        :description="t('reports.detail.banners.pending.description')"
      />

      <template v-if="execution.status === 'completed' && execution.result">
        <!-- Sections (Preview style: title + icon + metrics-count badge,
             metrics grid → TfoStatCard, tables → TfoDataTable) -->
        <TfoSectionCard
          v-for="(section, sIndex) in execution.result.sections"
          :key="sIndex"
          v-model:collapsed="sectionCollapsed[sIndex]"
          :title="section.title"
          :icon="sectionIconMap[section.type] || 'carbon:data-vis-1'"
        >
          <template #actions>
            <TfoBadge variant="info">
              {{ t('reports.preview.metricsCount', { n: section.metrics?.length ?? 0 }) }}
            </TfoBadge>
          </template>

          <!-- Metrics grid — Preview parity (TfoStatCard small in grid--stats) -->
          <div
            v-if="section.metrics?.length"
            class="grid grid--stats"
          >
            <TfoStatCard
              v-for="metric in section.metrics"
              :key="metric.label"
              size="small"
              :label="metric.label"
              :value="fmtMetric(metric.value, metric.unit)"
              icon="carbon:chart-line"
              :accent="metricAccent(metric)"
            />
          </div>

          <!-- Charts — TfoChartPanel stack with breathing room -->
          <div class="section-block">
            <ReportChartsSection
              :charts="section.charts"
              :section-type="section.type"
              :period-end="execution.result?.periodEnd || ''"
            />
          </div>

          <!-- Tables — Preview parity: TfoDataTable + rows-count subtitle -->
          <div class="section-block">
            <ReportTablesSection
              v-if="section.tables"
              :tables="section.tables"
            />
          </div>

          <TfoEmptyState
            v-if="isSectionEmpty(section)"
            icon="carbon:data-error"
            :title="t('reports.detail.emptySection.title')"
            :body="t('reports.detail.emptySection.description')"
          />
        </TfoSectionCard>
      </template>

      <TfoEmptyState
        v-if="execution.status === 'completed' && !execution.result"
        icon="carbon:document-blank"
        :title="t('reports.detail.noResult.title')"
        :body="t('reports.detail.noResult.description')"
      />
    </template>

    <TfoEmptyState
      v-else
      icon="carbon:document-unknown"
      :title="t('reports.detail.notFound.title')"
      :body="t('reports.detail.notFound.description')"
    >
      <template #actions>
        <TfoButton
          variant="primary"
          @click="goBack"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:arrow-left" />
          </template>
          {{ t('reports.detail.actions.backToReports') }}
        </TfoButton>
      </template>
    </TfoEmptyState>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/reports/reports-page.scss"></style>