<script setup lang="ts">
import { h } from 'vue';
import { useI18n } from 'vue-i18n';
import type { DataTableColumn } from 'naive-ui';
import { useReportsStore } from "@/store";
import { TfoSelect, TfoBadge } from "@/platform";
import { formatTimestamp, formatBytes, humanizeMetric, humanizeCell } from '@/utils/format';
import { sanitizeFilename } from '@/utils/export';
import { REPORT_TYPE_LABELS, REPORT_SCHEDULE_LABELS } from '@/types/report';
import config from '@/config';

const props = withDefaults(defineProps<{
  initialDefinitionId?: string;
}>(), {
  initialDefinitionId: undefined,
});

const reportsStore = useReportsStore();
const { t } = useI18n();

// ==================== State ====================

const previewDefinitionId = ref<string | null>(props.initialDefinitionId ?? null);

watch(() => props.initialDefinitionId, (val) => {
  if (val) previewDefinitionId.value = val;
});

const previewDefinition = computed(() =>
  previewDefinitionId.value
    ? reportsStore.definitions.find(d => d.id === previewDefinitionId.value) ?? null
    : null
);

const previewExecution = computed(() => {
  if (!previewDefinition.value) return null;
  return reportsStore.executions
    .filter(e => e.reportDefinitionId === previewDefinition.value!.id && e.status === 'completed')
    .sort((a, b) => b.createdAt - a.createdAt)[0] ?? null;
});

const definitionSelectOptions = computed(() =>
  reportsStore.definitions
    .map(d => ({ label: d.name, value: d.id }))
    .sort((a, b) => a.label.localeCompare(b.label))
);

// Derived display helpers
const sections = computed(() => previewExecution.value?.result?.sections ?? []);

const hasSummaryData = computed(() => {
  const s = previewExecution.value?.summary;
  return s != null && s.highlightValue != null && s.highlightLabel != null;
});

// Section icon map
const sectionIconMap: Record<string, string> = {
  utilization: 'carbon:chart-area',
  reliability: 'carbon:checkmark-filled',
  alerting: 'carbon:warning-alt',
  uptime: 'carbon:activity',
  user_management: 'carbon:group',
};

// ==================== Auto-fetch full execution ====================
// The list API returns executions without result data for performance.
// When a completed execution is found but result is null, fetch the full data.
const fetchingFull = ref(false);

watch(previewExecution, async (exec) => {
  if (exec && !exec.result && !fetchingFull.value && !config.useMock) {
    fetchingFull.value = true;
    try {
      await reportsStore.fetchExecution(exec.id);
    } catch {
      // Fetch error silently degrades; user sees loading spinner then empty state
    } finally {
      fetchingFull.value = false;
    }
  }
}, { immediate: true });

// ==================== Helpers ====================

function formatDateTime(dateStr: string): string {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const seconds = String(date.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

// Format metric value — delegates to the app-wide UNIT-AWARE humanizer
// (bytes→GB, ns/ms→duration, percent→"%", counts→separators). Strings pass
// through untouched; non-numeric/empty → "—".
function fmtMetric(v: number | string, unit?: string): string {
  if (typeof v === 'string') return v;
  return humanizeMetric(v, unit);
}

// ── Smart column renderers (matching Alert Rules datatable style) ──────────────

const STATUS_BADGE: Record<string, { bg: string; color: string }> = {
  up:       { bg: 'rgba(34,197,94,0.15)',   color: '#22c55e' },
  down:     { bg: 'rgba(239,68,68,0.15)',   color: '#ef4444' },
  degraded: { bg: 'rgba(245,158,11,0.15)',  color: '#f59e0b' },
  paused:   { bg: 'rgba(107,114,128,0.15)', color: '#6b7280' },
  pending:  { bg: 'rgba(99,102,241,0.15)',  color: '#6366f1' },
};

const STATUS_BADGE_STYLE = (bg: string, color: string) => ({
  display: 'inline-flex',
  alignItems: 'center',
  padding: '4px 12px',
  borderRadius: '4px',
  fontSize: '0.75rem',
  fontWeight: '600',
  backgroundColor: bg,
  color,
  textTransform: 'uppercase',
} as const);

function parseNumericValue(val: unknown, suffix: string): number | null {
  if (typeof val === 'number') return val;
  if (typeof val === 'string') {
    const n = parseFloat(val.replace(suffix, ''));
    return isNaN(n) ? null : n;
  }
  return null;
}

// ── Adaptive column widths: name/identifier columns get more room, the rest a
// readable minimum. scroll-x is the true sum so the table only scrolls when the
// columns genuinely overflow the modal (per TfoDataTable standard).
const WIDE_COL_KEYS = new Set(['name', 'monitor', 'instance', 'resource', 'host', 'service', 'user']);
const WIDE_COL_WIDTH = 220;
const BASE_COL_WIDTH = 150;
function colMinWidth(key: string): number {
  return WIDE_COL_KEYS.has(key) ? WIDE_COL_WIDTH : BASE_COL_WIDTH;
}
function tableScrollX(columns: Array<{ key: string }>): number {
  return columns.reduce((sum, c) => sum + colMinWidth(c.key), 0);
}

// ── SEVERITY → colorful TfoBadge (critical/fatal/error=red / high/warning=amber
// / medium/notice=cyan / low=green / debug=neutral) — same semantic mapping used
// across TFO severity surfaces. Unrecognized values fall back to a neutral badge.
const SEVERITY_BADGE_VARIANT: Record<string, 'error' | 'warning' | 'info' | 'success' | 'default'> = {
  critical: 'error',
  fatal: 'error',
  error: 'error',
  high: 'warning',
  warning: 'warning',
  warn: 'warning',
  medium: 'info',
  notice: 'info',
  info: 'info',
  low: 'success',
  debug: 'default',
};

function convertTableColumns(columns: Array<{ key: string; title: string }>): Array<DataTableColumn<Record<string, unknown>> & { subtitle?: string }> {
  return columns.map(col => ({
    title: col.title.toUpperCase(),
    // Two-line header (TFO standard): uppercase label + the underlying data
    // field as the muted caption.
    subtitle: col.key,
    key: col.key,
    minWidth: colMinWidth(col.key),
    resizable: true,
    ellipsis: { tooltip: true },
    render: (row: Record<string, unknown>) => {
      const value = row[col.key];

      // ── SEVERITY → colorful badge ─────────────────────────────────────────
      if (col.key === 'severity' || col.key === 'priority') {
        const s = String(value ?? '').toLowerCase();
        const variant = SEVERITY_BADGE_VARIANT[s] ?? 'default';
        return h(TfoBadge, { variant }, { default: () => String(value ?? '').toUpperCase() });
      }

      // ── STATUS → colored badge like Alert Rules ────────────────────────────
      if (col.key === 'status') {
        const s = String(value ?? '').toLowerCase();
        const cfg = STATUS_BADGE[s] ?? { bg: 'rgba(107,114,128,0.15)', color: '#6b7280' };
        return h('span', { style: STATUS_BADGE_STYLE(cfg.bg, cfg.color) }, s.toUpperCase());
      }

      // ── TYPE → colored badge (VM=indigo, K8s Node=cyan) ───────────────────
      if (col.key === 'type') {
        const t = String(value ?? '');
        const isK8s = t.toLowerCase().includes('k8s') || t.toLowerCase().includes('kubernetes');
        const cfg = isK8s
          ? { bg: 'rgba(6,182,212,0.15)', color: '#06b6d4' }
          : { bg: 'rgba(99,102,241,0.15)', color: '#818cf8' };
        return h('span', {
          style: {
            ...STATUS_BADGE_STYLE(cfg.bg, cfg.color),
            textTransform: 'none',
            letterSpacing: '0.2px',
          },
        }, t);
      }

      // ── UPTIME % → color-coded (green ≥99.9 / orange ≥95 / red <95) ──────
      if (col.key === 'uptime' || col.key === 'uptimePercent' || col.key === 'uptime24h') {
        const pct = parseNumericValue(value, '%');
        if (pct !== null) {
          const color = pct >= 99.9 ? '#22c55e' : pct >= 95 ? '#f59e0b' : '#ef4444';
          return h('span', {
            style: { fontWeight: '600', color, fontFamily: "'SF Mono', Monaco, monospace" },
          }, String(value));
        }
      }

      // ── RESPONSE TIME → color-coded (<200ms green / <500ms orange / red) ──
      if (['avgResponse', 'responseTime', 'avgResponseTime', 'lastResponseTime'].includes(col.key)) {
        const ms = parseNumericValue(value, 'ms');
        if (ms !== null) {
          const color = ms < 200 ? '#22c55e' : ms < 500 ? '#f59e0b' : '#ef4444';
          return h('span', {
            style: { fontWeight: '600', color, fontFamily: "'SF Mono', Monaco, monospace" },
          }, String(value));
        }
      }

      // ── NETWORK IN / OUT → colored bytes ─────────────────────────────────
      if (col.key === 'networkIn' || col.key === 'networkOut') {
        const bytes = typeof value === 'number' ? value : (typeof value === 'string' ? parseInt(value, 10) || 0 : 0);
        const isIn = col.key === 'networkIn';
        return h('span', {
          style: { fontWeight: 600, color: isIn ? '#22c55e' : '#3b82f6', fontFamily: "'SF Mono', Monaco, monospace", fontSize: '0.8125rem' },
        }, `${formatBytes(bytes)} ${isIn ? 'recv' : 'sent'}`);
      }

      // ── NAME / MONITOR → multi-line (bold name + subtitle + optional tags) ─
      const subKey = `${col.key}_sub`;
      const tagsKey = `${col.key}_tags`;
      const subtitle = row[subKey] as string | undefined;
      const tags = row[tagsKey] as string[] | undefined;
      if (subtitle || (tags && tags.length > 0)) {
        const children: any[] = [
          h('div', { style: { fontWeight: 600, fontSize: '0.875rem' } }, String(value ?? '-')),
        ];
        if (subtitle) {
          children.push(h('div', {
            style: {
              fontSize: '0.6875rem',
              fontFamily: "'SF Mono', Monaco, monospace",
              opacity: 0.55,
              fontWeight: 400,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            },
          }, subtitle));
        }
        if (tags && tags.length > 0) {
          children.push(h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '3px', marginTop: '2px' } },
            tags.slice(0, 5).map(tag => h('span', {
              style: {
                display: 'inline-block',
                padding: '1px 6px',
                borderRadius: '3px',
                fontSize: '0.625rem',
                fontWeight: 600,
                background: 'rgba(99,102,241,0.12)',
                color: '#818cf8',
              },
            }, tag)),
          ));
        }
        return h('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px', padding: '2px 0' } }, children);
      }

      // ── NUMERIC cells → unit-aware humanizer (bytes/ms/percent/count by
      //    column-key heuristic). Non-numeric strings pass through unchanged. ──
      if (typeof value === 'number' && Number.isFinite(value)) {
        return h('span', {}, humanizeCell(value, col.key));
      }

      return h('span', {}, String(value ?? '-'));
    },
  }));
}

// ── Presentation maps (TFO badge/accent) ───────────────────────────────────

type BadgeVariant = 'default' | 'success' | 'warning' | 'error' | 'info' | 'new';
type StatAccent = 'default' | 'primary' | 'success' | 'warning' | 'error' | 'info';

const typeBadgeVariant: Record<string, BadgeVariant> = {
  comprehensive: 'new',
  alerting: 'warning',
  reliability: 'success',
  uptime: 'success',
  utilization: 'info',
  user_management: 'info',
};

const scheduleBadgeVariant: Record<string, BadgeVariant> = {
  daily: 'info',
  weekly: 'success',
  monthly: 'warning',
  on_demand: 'default',
};

const sectionBadgeVariant: Record<string, BadgeVariant> = {
  utilization: 'info',
  reliability: 'success',
  alerting: 'warning',
  uptime: 'success',
  user_management: 'new',
};

function metricAccent(status?: string): StatAccent {
  if (status === 'good' || status === 'success') return 'success';
  if (status === 'warning') return 'warning';
  if (status === 'critical' || status === 'bad' || status === 'error') return 'error';
  return 'default';
}

function metricDelta(metric: { trend?: number; unit?: string }):
  | { value: string; direction: 'up' | 'down' | 'flat' }
  | undefined {
  if (metric.trend === undefined || metric.trend === 0) return undefined;
  const unit = metric.unit === '%' ? 'pp' : metric.unit ?? '';
  return {
    value: `${Math.abs(metric.trend)}${unit}`,
    direction: metric.trend > 0 ? 'up' : 'down',
  };
}

// Metadata for the document header key/value grid.
const metaItems = computed(() => {
  const exec = previewExecution.value;
  const def = previewDefinition.value;
  if (!exec || !def) return [];
  return [
    {
      label: t('reports.preview.meta.period'),
      value: `${formatDateTime(exec.periodStart)} → ${formatDateTime(exec.periodEnd)}`,
      icon: 'carbon:calendar',
    },
    { label: t('reports.preview.meta.generated'), value: formatTimestamp(exec.createdAt), icon: 'carbon:time' },
    {
      label: t('reports.preview.meta.triggeredBy'),
      value: exec.triggeredBy === 'manual' ? t('reports.detail.triggeredBy.manual') : t('reports.detail.triggeredBy.scheduler'),
      icon: 'carbon:user',
    },
    {
      label: t('reports.preview.meta.sections'),
      value: def.sections.length ? def.sections.map((s) => s.title).join(', ') : t('reports.preview.noneConfigured'),
      icon: 'carbon:list-checked',
    },
  ];
});

// ==================== Exposed API ====================

function setDefinition(id: string | null) {
  previewDefinitionId.value = id;
}

defineExpose({ setDefinition });
</script>

<template>
  <div class="reports-page">
    <!-- Toolbar -->
    <TfoCard>
      <div class="grid grid--2">
        <TfoSelect
          v-model:value="previewDefinitionId"
          :options="definitionSelectOptions"
          :placeholder="t('reports.preview.selectPlaceholder')"
          clearable
          size="medium"
        />
        <div
          v-if="previewDefinition"
          class="tfo-badge-row"
        >
          <TfoBadge :variant="typeBadgeVariant[previewDefinition.type] ?? 'info'">
            {{ REPORT_TYPE_LABELS[previewDefinition.type].label }}
          </TfoBadge>
          <TfoBadge :variant="scheduleBadgeVariant[previewDefinition.schedule] ?? 'default'">
            {{ REPORT_SCHEDULE_LABELS[previewDefinition.schedule].label }}
          </TfoBadge>
        </div>
      </div>
    </TfoCard>

    <!-- No selection -->
    <TfoEmptyState
      v-if="!previewDefinition"
      icon="carbon:report-data"
      :title="t('reports.preview.noSelection.title')"
      :body="t('reports.preview.noSelection.description')"
    />

    <!-- No completed execution -->
    <TfoEmptyState
      v-else-if="!previewExecution"
      icon="carbon:no-data"
      :title="t('reports.preview.noExecution.title', { name: previewDefinition.name })"
      :body="t('reports.preview.noExecution.description')"
    />

    <!-- Report Document Preview -->
    <template v-else>
      <!-- Document Header -->
      <TfoCard :title="previewDefinition.name">
        <template #actions>
          <TfoBadge :variant="typeBadgeVariant[previewDefinition.type] ?? 'info'">
            {{ REPORT_TYPE_LABELS[previewDefinition.type].label }}
          </TfoBadge>
          <TfoBadge variant="success">
            {{ t('reports.preview.completed') }}
          </TfoBadge>
          <TfoBadge
            v-if="previewExecution.executionTimeMs != null"
            variant="default"
          >
            {{ humanizeMetric(previewExecution.executionTimeMs, 'ms') }}
          </TfoBadge>
          <TfoBadge variant="default">
            {{ previewDefinition.format.toUpperCase() }}
          </TfoBadge>
        </template>

        <p
          v-if="previewDefinition.description"
          class="text-muted"
        >
          {{ previewDefinition.description }}
        </p>
        <TfoKeyValueGrid
          :items="metaItems"
          :columns="4"
        />
      </TfoCard>

      <!-- Summary Highlight (only when real data available) -->
      <div
        v-if="hasSummaryData"
        class="grid grid--2"
      >
        <TfoStatCard
          size="small"
          :label="previewExecution.summary!.highlightLabel"
          :value="fmtMetric(previewExecution.summary!.highlightValue, previewExecution.summary!.highlightUnit)"
          icon="carbon:meter"
          :accent="metricAccent(previewExecution.summary!.status)"
        />
        <TfoStatCard
          size="small"
          :label="t('reports.preview.metricsTracked')"
          :value="previewExecution.summary!.totalMetrics"
          icon="carbon:chart-line"
          format="number"
        />
      </div>

      <!-- Sections with real data -->
      <template v-if="sections.length">
        <TfoCard
          v-for="section in sections"
          :key="section.type"
          :title="section.title"
          :icon="sectionIconMap[section.type] || 'carbon:data-vis-1'"
        >
          <template #actions>
            <TfoBadge :variant="sectionBadgeVariant[section.type] ?? 'info'">
              {{ t('reports.preview.metricsCount', { n: section.metrics.length }) }}
            </TfoBadge>
          </template>

          <!-- Metrics Grid -->
          <div
            v-if="section.metrics.length"
            class="grid grid--stats"
          >
            <TfoStatCard
              v-for="metric in section.metrics"
              :key="metric.label"
              size="small"
              :label="metric.label"
              :value="fmtMetric(metric.value, metric.unit)"
              :accent="metricAccent(metric.status)"
              :delta="metricDelta(metric)"
            />
          </div>

          <!-- Data Tables -->
          <div
            v-if="section.tables && section.tables.length"
            class="grid"
          >
            <TfoDataTable
              v-for="table in section.tables"
              :key="table.title"
              :title="table.title"
              icon="carbon:table"
              :subtitle="t('reports.preview.tableRows', { n: table.rows.length })"
              :columns="convertTableColumns(table.columns)"
              :data="table.rows"
              :scroll-x="tableScrollX(table.columns)"
              show-count
              :count-label="t('reports.preview.rowsLabel')"
              searchable
              :search-placeholder="t('common.search')"
              exportable
              :export-filename="sanitizeFilename(table.title, 'report-table')"
              size="small"
            />
          </div>
        </TfoCard>
      </template>

      <!-- Loading full execution data -->
      <TfoSpinner
        v-else-if="fetchingFull"
        size="large"
        :label="t('reports.preview.loadingData')"
      />

      <!-- Empty result state -->
      <TfoCard v-else>
        <TfoEmptyState
          icon="carbon:document-unknown"
          :title="t('reports.preview.noContent.title')"
          :body="t('reports.preview.noContent.description')"
        />
        <div
          v-if="previewDefinition.sections.length"
          class="tfo-badge-row"
        >
          <span class="text-muted">{{ t('reports.preview.expectedSections') }}</span>
          <TfoBadge
            v-for="s in previewDefinition.sections"
            :key="s.type"
            variant="default"
            :icon="sectionIconMap[s.type] || 'carbon:data-vis-1'"
          >
            {{ s.title }}
          </TfoBadge>
        </div>
      </TfoCard>
    </template>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/reports/ReportPreview.scss"></style>