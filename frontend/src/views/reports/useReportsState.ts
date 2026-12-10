import { h } from 'vue';
import { provide, inject, type InjectionKey } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter, useRoute } from 'vue-router';
import { Icon } from '@iconify/vue';
import type { DataTableColumn, SelectOption } from 'naive-ui';
import type { EChartsOption } from 'echarts';
import { NTag, useDialog, useMessage } from 'naive-ui';
import TfoTableActionMenu from '@/platform/components/tables/TfoTableActionMenu.vue';
import { createActionColumn, timeCell } from '@/platform';
import { tfoTooltipContainer, tfoTooltipHtml } from '@/platform/utils/tfoEChartsTooltip';
import { useReportsStore, useAlertsStore } from '@/store';
import { formatTimestamp, humanizeMetric } from '@/utils/format';
import { useStatPanelsFromRegistry } from '@/composables/useStatPanelsFromRegistry';
import { usePagination } from '@/composables/usePagination';
import type ReportPreview from './components/ReportPreview.vue';
import type {
  ReportDefinition,
  ReportExecution,
  ReportType,
  ReportSchedule,
  ReportStatus,
  ReportSectionConfig,
  ScheduleConfig,
  CreateReportDefinitionRequest,
} from '@/types/report';
import {
  REPORT_TYPE_LABELS,
  REPORT_SCHEDULE_LABELS,
  REPORT_STATUS_LABELS,
} from '@/types/report';

/**
 * Owns all shared state and handlers for the Reports view.
 * Called once by index.vue; descendants consume via {@link useReports}.
 */
function createReportsState() {
  const { t } = useI18n();
  const router = useRouter();
  const route = useRoute();
  const reportsStore = useReportsStore();
  const alertsStore = useAlertsStore();

  // Detail mode: when route has :id param, the detail panel takes over.
  const detailId = computed(() => route.params.id as string | undefined);

  const { paginationConfig: schedulePagination } = usePagination(10);
  const { paginationConfig: executionPagination } = usePagination(10);
  const dialog = useDialog();
  const message = useMessage();

  // Email channels (type=email only) for Delivery tab
  const emailChannelOptions = computed(() =>
    alertsStore.notificationChannels
      .filter((c: any) => c.type === 'email')
      .map((c: any) => ({
        label: c.enabled ? `${c.name}` : t('reports.channels.disabledLabel', { name: c.name }),
        value: c.id,
        disabled: !c.enabled,
        description: (c.config?.recipients as string[] | undefined)?.join(', ') ?? '',
      })),
  );

  // All other channels (Slack, Discord, Teams, Webhook, Telegram, etc.)
  const allChannelOptions = computed(() =>
    alertsStore.notificationChannels
      .filter((c: any) => c.type !== 'email')
      .map((c: any) => ({
        label: c.enabled ? `${c.name}` : `${c.name} — disabled`,
        value: c.id,
        channelType: c.type,
        disabled: !c.enabled,
      })),
  );

  const channelIconMap: Record<string, string> = {
    slack: 'mdi:slack',
    discord: 'mdi:discord',
    msteams: 'simple-icons:microsoftteams',
    teams: 'simple-icons:microsoftteams',
    telegram: 'mdi:telegram',
    webhook: 'carbon:webhook',
    pagerduty: 'simple-icons:pagerduty',
    opsgenie: 'simple-icons:opsgenie',
    zoom: 'mdi:zoom',
    default: 'carbon:notification',
  };

  function renderChannelLabel(option: SelectOption & { channelType?: string }) {
    const icon = channelIconMap[option.channelType ?? 'default'] ?? channelIconMap['default'];
    return h('div', { style: 'display: flex; align-items: center; gap: 8px; padding: 2px 0' }, [
      h(Icon, { icon, width: 15, height: 15, style: 'flex-shrink:0; color: var(--n-text-color-3)' }),
      h('span', { style: 'font-size: 13px' }, option.label as string),
    ]);
  }

  function renderChannelTag({
    option,
    handleClose,
  }: {
    option: SelectOption & { channelType?: string };
    handleClose: () => void;
  }) {
    const icon = channelIconMap[option.channelType ?? 'default'] ?? channelIconMap['default'];
    return h(
      NTag,
      {
        closable: true,
        onClose: handleClose,
        size: 'small',
        style: 'display: inline-flex; align-items: center; gap: 4px; max-width: 240px;',
      },
      {
        default: () =>
          h('div', { style: 'display: flex; align-items: center; gap: 4px; overflow: hidden' }, [
            h(Icon, { icon, width: 12, height: 12, style: 'flex-shrink: 0; color: var(--n-text-color-3)' }),
            h(
              'span',
              { style: 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px' },
              option.label as string,
            ),
          ]),
      },
    );
  }

  function renderEmailChannelLabel(option: SelectOption & { description?: string }) {
    return h('div', { style: 'display: flex; align-items: center; gap: 8px; padding: 2px 0' }, [
      h(Icon, { icon: 'carbon:email', width: 15, height: 15, style: 'flex-shrink:0; color: var(--n-text-color-3)' }),
      h('div', { style: 'display: flex; flex-direction: column; line-height: 1.4' }, [
        h('span', { style: 'font-size: 13px' }, option.label as string),
        option.description
          ? h('span', { style: 'font-size: 11px; color: var(--n-text-color-3)' }, option.description as string)
          : null,
      ]),
    ]);
  }

  function renderEmailChannelTag({
    option,
    handleClose,
  }: {
    option: SelectOption & { description?: string };
    handleClose: () => void;
  }) {
    return h(
      NTag,
      {
        closable: true,
        onClose: handleClose,
        size: 'small',
        style: 'display: inline-flex; align-items: center; gap: 4px; max-width: 240px;',
      },
      {
        default: () =>
          h('div', { style: 'display: flex; align-items: center; gap: 4px; overflow: hidden' }, [
            h(Icon, { icon: 'carbon:email', width: 12, height: 12, style: 'flex-shrink: 0; color: var(--n-text-color-3)' }),
            h(
              'span',
              { style: 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px' },
              option.label as string,
            ),
          ]),
      },
    );
  }

  // Helper function to format datetime string to YYYY-MM-DD HH:mm:ss
  function formatDateTime(dateStr: string): string {
    if (!dateStr) return '-';
    // Remove timezone info and format to YYYY-MM-DD HH:mm:ss
    const date = new Date(dateStr);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');
    return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
  }

  // ==================== Schedules Tab (read-only) ====================

  const dayOfWeekLabels = computed<Record<number, string>>(() => ({
    0: t('reports.dayOfWeek.sunday'),
    1: t('reports.dayOfWeek.monday'),
    2: t('reports.dayOfWeek.tuesday'),
    3: t('reports.dayOfWeek.wednesday'),
    4: t('reports.dayOfWeek.thursday'),
    5: t('reports.dayOfWeek.friday'),
    6: t('reports.dayOfWeek.saturday'),
  }));

  function computeNextRun(def: ReportDefinition): string {
    const cfg = def.scheduleConfig;
    const time = `${String(cfg.hour).padStart(2, '0')}:00`;
    if (def.schedule === 'daily') return t('reports.nextRun.daily', { time, tz: cfg.timezone });
    if (def.schedule === 'weekly')
      return t('reports.nextRun.weekly', {
        day: dayOfWeekLabels.value[cfg.dayOfWeek ?? 1] || t('reports.dayOfWeek.monday'),
        time,
        tz: cfg.timezone,
      });
    if (def.schedule === 'monthly') {
      const d = cfg.dayOfMonth ?? 1;
      const suffix = d === 1 ? 'st' : d === 2 ? 'nd' : d === 3 ? 'rd' : 'th';
      return t('reports.nextRun.monthly', { day: `${d}${suffix}`, time, tz: cfg.timezone });
    }
    return '-';
  }

  function getLastExecutionLabel(
    definitionId: string,
  ): { type: 'success' | 'info' | 'warning' | 'error' | 'default'; label: string } {
    const execs = reportsStore.executionsByDefinition[definitionId];
    const status = execs?.length ? [...execs].sort((a, b) => b.createdAt - a.createdAt)[0].status : 'none';
    const map: Record<string, { type: 'success' | 'info' | 'warning' | 'error' | 'default'; label: string }> = {
      completed: { type: 'success', label: t('reports.executionStatus.completed') },
      running: { type: 'info', label: t('reports.executionStatus.running') },
      pending: { type: 'warning', label: t('reports.executionStatus.pending') },
      failed: { type: 'error', label: t('reports.executionStatus.failed') },
      none: { type: 'default', label: t('reports.executionStatus.none') },
    };
    return map[status] || map.none;
  }

  const scheduleSearch = ref('');

  // Filter bar state (TfoFilterSection — mirrors InfraVmFilterSection pattern)
  const filterType = ref<string | null>(null);
  const filterSchedule = ref<string | null>(null);
  const filterStatus = ref<string | null>(null);

  function applyFilters() {
    // Filters are reactive — filteredDefinitions already reacts to these refs.
  }

  function resetFilters() {
    filterType.value = null;
    filterSchedule.value = null;
    filterStatus.value = null;
  }

  const scheduledDefinitions = computed(() => reportsStore.definitions.filter((d) => d.schedule !== 'on_demand'));

  // ---- Schedules tab: own filter state (status / frequency / type) ----
  const scheduleFilterStatus = ref<string | null>(null);
  const scheduleFilterFrequency = ref<string | null>(null);
  const scheduleFilterType = ref<string | null>(null);

  function applyScheduleFilters() {
    // Reactive — filteredSchedules already reacts to these refs.
  }

  function resetScheduleFilters() {
    scheduleFilterStatus.value = null;
    scheduleFilterFrequency.value = null;
    scheduleFilterType.value = null;
    scheduleSearch.value = '';
  }

  const filteredSchedules = computed(() => {
    const q = scheduleSearch.value.trim().toLowerCase();
    const list = scheduledDefinitions.value.filter((d) => {
      if (q && !(
        d.name.toLowerCase().includes(q) ||
        d.type.toLowerCase().includes(q) ||
        d.schedule.toLowerCase().includes(q)
      )) {
        return false;
      }
      if (scheduleFilterStatus.value === 'enabled' && !d.enabled) return false;
      if (scheduleFilterStatus.value === 'disabled' && d.enabled) return false;
      if (scheduleFilterFrequency.value && d.schedule !== scheduleFilterFrequency.value) return false;
      if (scheduleFilterType.value && d.type !== scheduleFilterType.value) return false;
      return true;
    });
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  });

  // ---- Schedules tab: stat panel row (4 cards from real schedule data) ----
  const scheduleStatCards = computed(() => {
    const all = scheduledDefinitions.value;
    const active = all.filter((d) => d.enabled).length;
    const paused = all.length - active;
    // "Due soon" = enabled daily schedules (guaranteed to run within 24h).
    const dueSoon = all.filter((d) => d.enabled && d.schedule === 'daily').length;
    return [
      {
        label: t('reports.scheduleStats.total'),
        value: all.length,
        icon: 'carbon:calendar',
        accent: 'primary' as const,
        valueColor: '#6366f1',
        format: 'number' as const,
      },
      {
        label: t('reports.scheduleStats.active'),
        value: active,
        icon: 'carbon:play-filled-alt',
        accent: 'success' as const,
        valueColor: '#22c55e',
        format: 'number' as const,
      },
      {
        label: t('reports.scheduleStats.paused'),
        value: paused,
        icon: 'carbon:pause',
        accent: 'warning' as const,
        valueColor: '#f59e0b',
        format: 'number' as const,
      },
      {
        label: t('reports.scheduleStats.dueSoon'),
        value: dueSoon,
        icon: 'carbon:time',
        accent: 'info' as const,
        valueColor: '#06b6d4',
        format: 'number' as const,
      },
    ];
  });

  const scheduleTypeOptions = computed(() => [
    { label: t('reports.reportType.utilization'), value: 'utilization' },
    { label: t('reports.reportType.reliability'), value: 'reliability' },
    { label: t('reports.reportType.alerting'), value: 'alerting' },
    { label: t('reports.reportType.uptime'), value: 'uptime' },
    { label: t('reports.reportType.user_management'), value: 'user_management' },
    { label: t('reports.reportType.comprehensive'), value: 'comprehensive' },
  ]);

  const scheduleFrequencyOptions = computed(() => [
    { label: t('reports.scheduleFreq.daily'), value: 'daily' },
    { label: t('reports.scheduleFreq.weekly'), value: 'weekly' },
    { label: t('reports.scheduleFreq.monthly'), value: 'monthly' },
  ]);

  const scheduleStatusOptions = computed(() => [
    { label: t('reports.filter.statusEnabled'), value: 'enabled' },
    { label: t('reports.filter.statusDisabled'), value: 'disabled' },
  ]);

  const scheduleReadOnlyColumns = computed<Array<DataTableColumn<ReportDefinition> & { subtitle?: string }>>(() => [
    {
      title: t('reports.columns.name'),
      subtitle: t('reports.columns.sub.scheduledReport'),
      key: 'name',
      minWidth: 260,
      sorter: (a, b) => a.name.localeCompare(b.name),
      defaultSortOrder: 'ascend',
      render: (row) =>
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0, overflow: 'hidden' } }, [
          h(
            'div',
            {
              style: {
                fontWeight: 600,
                fontSize: '14px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              },
            },
            row.name,
          ),
          row.description
            ? h(
                'div',
                {
                  style: {
                    fontSize: '12px',
                    opacity: 0.6,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  },
                },
                row.description,
              )
            : null,
        ]),
    },
    {
      title: t('reports.columns.type'),
      subtitle: t('reports.columns.sub.category'),
      key: 'type',
      width: 160,
      sorter: (a, b) => a.type.localeCompare(b.type),
      render: (row) => {
        const typeMap: Record<ReportType, 'info' | 'success' | 'warning' | 'default' | 'primary'> = {
          comprehensive: 'primary',
          alerting: 'warning',
          reliability: 'success',
          utilization: 'info',
          uptime: 'success',
          user_management: 'default',
          observability: 'info',
          executive: 'primary',
        };
        const typeInfo = REPORT_TYPE_LABELS[row.type];
        return h(NTag, { type: typeMap[row.type] ?? 'default', size: 'small', bordered: false }, () => typeInfo?.label ?? row.type);
      },
    },
    {
      title: t('reports.columns.schedule'),
      subtitle: t('reports.columns.sub.cadence'),
      key: 'schedule',
      width: 110,
      sorter: (a, b) => a.schedule.localeCompare(b.schedule),
      render: (row) => {
        const schedMap: Record<ReportSchedule, 'info' | 'success' | 'warning' | 'default'> = {
          daily: 'info',
          weekly: 'success',
          monthly: 'warning',
          on_demand: 'default',
        };
        return h(
          NTag,
          { type: schedMap[row.schedule], size: 'small', bordered: false },
          () => REPORT_SCHEDULE_LABELS[row.schedule].label,
        );
      },
    },
    {
      title: t('reports.columns.nextRun'),
      subtitle: t('reports.columns.sub.upcoming'),
      key: 'nextRun',
      width: 270,
      render: (row) =>
        h('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px' } }, [
          h(Icon, { icon: 'carbon:calendar', style: 'font-size: 14px; color: var(--n-text-color-3)' }),
          h('span', null, computeNextRun(row)),
        ]),
    },
    {
      title: t('reports.columns.lastExecution'),
      subtitle: t('reports.columns.sub.recentOutcome'),
      key: 'lastExecution',
      width: 145,
      render: (row) => {
        const cfg = getLastExecutionLabel(row.id);
        return h(NTag, { type: cfg.type, size: 'small' }, () => cfg.label);
      },
    },
    {
      title: t('reports.columns.status'),
      subtitle: t('reports.columns.sub.state'),
      key: 'status',
      width: 95,
      align: 'center',
      render: (row) =>
        h(
          NTag,
          { type: row.enabled ? 'success' : 'default', size: 'small', bordered: false },
          () => (row.enabled ? t('reports.scheduleStatus.active') : t('reports.scheduleStatus.paused')),
        ),
    },
    {
      title: t('reports.columns.created'),
      subtitle: t('reports.columns.sub.timestamp'),
      key: 'createdAt',
      width: 170,
      sorter: (a, b) => a.createdAt - b.createdAt,
      render: (row) => timeCell(row.createdAt),
    },
    createActionColumn<ReportDefinition>(
      [
        { key: 'run', icon: 'carbon:play', label: t('reports.actions.runNow') },
        { key: 'view', icon: 'carbon:magnify', label: t('reports.actions.view') },
        { key: 'edit', icon: 'carbon:edit', label: t('reports.actions.edit') },
        { key: 'toggle', icon: 'carbon:power', label: t('reports.actions.toggleStatus') },
        { key: 'delete', icon: 'carbon:trash-can', label: t('reports.actions.delete'), danger: true },
      ],
      (key, row) => {
        if (key === 'run') handleGenerate(row.id);
        else if (key === 'view') handlePreview(row);
        else if (key === 'edit') handleEdit(row);
        else if (key === 'toggle') handleToggleEnabled(row);
        else if (key === 'delete') handleDelete(row.id);
      },
    ),
  ]);

  // Search
  const definitionSearch = ref('');
  const executionSearch = ref('');
  const activeTab = ref('overview');

  // Sync active tab from query param (e.g. ?tab=executions)
  watch(
    () => route.query.tab,
    (tab) => {
      activeTab.value = (tab as string) || 'definitions';
    },
    { immediate: true },
  );

  const viewMode = ref<'table' | 'grid'>('table');
  const executionViewMode = ref<'table' | 'grid'>('table');
  const definitionsExpanded = ref(true);
  const executionsExpanded = ref(true);

  // Create/edit modal vertical tab
  const activeReportTab = ref<'basic' | 'schedule' | 'content' | 'delivery'>('basic');

  // Create modal
  const showCreateModal = ref(false);
  const editingDefinitionId = ref<string | null>(null);

  const createForm = ref<{
    name: string;
    type: ReportType;
    schedule: ReportSchedule;
    sections: string[];
    hour: number;
    timezone: string;
    channelIds: string[];
    notificationChannelIds: string[];
    format: string;
  }>({
    name: '',
    type: 'comprehensive',
    schedule: 'weekly',
    sections: ['utilization', 'reliability', 'alerting', 'user_management'],
    hour: 8,
    timezone: 'UTC',
    channelIds: [],
    notificationChannelIds: [],
    format: 'pdf',
  });

  // Options
  const typeOptions = computed(() => [
    { label: t('reports.reportType.utilization'), value: 'utilization' },
    { label: t('reports.reportType.reliability'), value: 'reliability' },
    { label: t('reports.reportType.alerting'), value: 'alerting' },
    { label: t('reports.reportType.user_management'), value: 'user_management' },
    { label: t('reports.reportType.comprehensive'), value: 'comprehensive' },
  ]);

  const scheduleOptions = computed(() => [
    { label: t('reports.scheduleFreq.daily'), value: 'daily' },
    { label: t('reports.scheduleFreq.weekly'), value: 'weekly' },
    { label: t('reports.scheduleFreq.monthly'), value: 'monthly' },
    { label: t('reports.scheduleFreq.on_demand'), value: 'on_demand' },
  ]);

  const formatOptions = [
    { label: 'PDF', value: 'pdf' },
    { label: 'JSON', value: 'json' },
    { label: 'CSV', value: 'csv' },
    { label: 'HTML', value: 'html' },
  ];

  const sectionOptions = computed(() => [
    { label: t('reports.reportType.utilization'), value: 'utilization' },
    { label: t('reports.reportType.reliability'), value: 'reliability' },
    { label: t('reports.reportType.alerting'), value: 'alerting' },
    { label: t('reports.reportType.uptime'), value: 'uptime' },
    { label: t('reports.reportType.user_management'), value: 'user_management' },
  ]);

  const timezoneOptions = [
    { label: 'UTC', value: 'UTC' },
    { label: 'America/New_York', value: 'America/New_York' },
    { label: 'America/Chicago', value: 'America/Chicago' },
    { label: 'America/Denver', value: 'America/Denver' },
    { label: 'America/Los_Angeles', value: 'America/Los_Angeles' },
    { label: 'Europe/London', value: 'Europe/London' },
    { label: 'Europe/Berlin', value: 'Europe/Berlin' },
    { label: 'Asia/Jakarta', value: 'Asia/Jakarta' },
    { label: 'Asia/Tokyo', value: 'Asia/Tokyo' },
    { label: 'Asia/Shanghai', value: 'Asia/Shanghai' },
    { label: 'Australia/Sydney', value: 'Australia/Sydney' },
  ];

  // Stat panel cards driven by the stat-panel-registry
  const statCards = useStatPanelsFromRegistry(
    ['RPT20001', 'RPT20002', 'RPT20003', 'RPT20004'],
    {
      RPT20001: computed(() => reportsStore.stats?.totalDefinitions ?? 0),
      RPT20002: computed(() => reportsStore.stats?.activeSchedules ?? 0),
      RPT20003: computed(() => reportsStore.stats?.last24hExecutions ?? 0),
      RPT20004: computed(() =>
        // failedRate is already a percentage (0–100) — the banner logic below
        // compares it against 20 and prints it directly. Do NOT ×100 again
        // (that produced the 830% double-multiplication bug).
        reportsStore.stats ? `${reportsStore.stats.failedRate.toFixed(1)}` : '0',
      ),
    },
    undefined,
    { sizeOverride: 'default' },
  );

  // ==================== Overview visualisations ====================

  const DAY_MS = 86_400_000;

  // Executions-over-time: last 14 days, stacked completed vs failed counts.
  const executionsChartOption = computed<EChartsOption>(() => {
    const days = 14;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const buckets: string[] = [];
    // Full `yyyy-mm-dd` date per bucket — the category label ("Aug 14") is too
    // short for the TFO tooltip header, so the formatter reads from this list.
    const bucketDates: string[] = [];
    const completed: number[] = [];
    const failed: number[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const start = today.getTime() - i * DAY_MS;
      const end = start + DAY_MS;
      const d = new Date(start);
      const pad = (n: number) => String(n).padStart(2, '0');
      buckets.push(new Date(start).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }));
      bucketDates.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`);
      const inDay = reportsStore.executions.filter((e) => e.createdAt >= start && e.createdAt < end);
      completed.push(inDay.filter((e) => e.status === 'completed').length);
      failed.push(inDay.filter((e) => e.status === 'failed').length);
    }
    // TFO-standard tooltip: bold `yyyy-mm-dd` header + dashed divider +
    // key:value rows (via the shared tfoTooltipContainer/tfoTooltipHtml).
    // Needed here because the category axis carries short labels ("Aug 14")
    // that the generic axis tooltip would show verbatim.
    return {
      tooltip: {
        trigger: 'axis',
        ...tfoTooltipContainer(),
        formatter: (params: unknown) => {
          const arr = Array.isArray(params) ? params : [params];
          if (arr.length === 0) return '';
          const first = arr[0] as { dataIndex?: number; axisValue?: string };
          const idx = first.dataIndex ?? 0;
          const rows = arr.map((p: unknown) => {
            const item = p as { seriesName?: string; value?: number | (number | string)[]; color?: string };
            const val = Array.isArray(item.value) ? item.value[item.value.length - 1] : item.value;
            return {
              label: item.seriesName ?? '',
              value: String(val ?? 0),
              swatch: item.color,
            };
          });
          return tfoTooltipHtml({
            title: bucketDates[idx] ?? String(first.axisValue ?? ''),
            rows,
          });
        },
      },
      xAxis: { type: 'category', data: buckets, boundaryGap: true },
      yAxis: { type: 'value', minInterval: 1 },
      series: [
        { name: t('reports.executionStatus.completed'), type: 'bar', stack: 'runs', itemStyle: { color: '#22c55e' }, data: completed },
        { name: t('reports.executionStatus.failed'), type: 'bar', stack: 'runs', itemStyle: { color: '#ef4444' }, data: failed },
      ],
    };
  });

  // Most-run reports (top 5 by execution count).
  const mostRunItems = computed(() => {
    const byDef = reportsStore.executionsByDefinition;
    const rows = reportsStore.definitions.map((d) => ({
      def: d,
      count: byDef[d.id]?.length ?? 0,
    }));
    const ranked = rows.filter((r) => r.count > 0).sort((a, b) => b.count - a.count).slice(0, 5);
    const max = ranked[0]?.count ?? 1;
    return ranked.map((r) => ({
      label: r.def.name,
      sublabel: REPORT_TYPE_LABELS[r.def.type]?.label ?? r.def.type,
      value: r.count,
      displayValue: t('reports.overview.runsCount', { n: r.count }),
      percent: Math.round((r.count / max) * 100),
      color: 'var(--primary)',
    }));
  });

  // Health donut of execution outcomes.
  const healthDonutSegments = computed(() => {
    const g = reportsStore.executionsByStatus;
    return [
      { label: t('reports.executionStatus.completed'), value: g.completed.length, color: '#22c55e' },
      { label: t('reports.executionStatus.running'), value: g.running.length, color: '#06b6d4' },
      { label: t('reports.executionStatus.pending'), value: g.pending.length, color: '#f59e0b' },
      { label: t('reports.executionStatus.failed'), value: g.failed.length, color: '#ef4444' },
    ].filter((s) => s.value > 0);
  });

  // Overview severity banner reflecting recent failure rate.
  const overviewBanner = computed(() => {
    const failedRate = reportsStore.stats?.failedRate ?? 0;
    const failedCount = reportsStore.executionsByStatus.failed.length;
    if (failedRate >= 20 || failedCount >= 5) {
      return {
        severity: 'critical' as const,
        title: t('reports.overview.banner.critical.title'),
        description: t('reports.overview.banner.critical.description', { rate: failedRate.toFixed(1) }),
        count: failedCount,
      };
    }
    if (failedRate > 0 || failedCount > 0) {
      return {
        severity: 'warning' as const,
        title: t('reports.overview.banner.warning.title'),
        description: t('reports.overview.banner.warning.description', { rate: failedRate.toFixed(1) }),
        count: failedCount,
      };
    }
    return {
      severity: 'success' as const,
      title: t('reports.overview.banner.success.title'),
      description: t('reports.overview.banner.success.description'),
      count: 0,
    };
  });

  // Filtered definitions
  const filteredDefinitions = computed(() => {
    const list = definitionSearch.value.trim()
      ? reportsStore.definitions.filter(
          (d) =>
            d.name.toLowerCase().includes(definitionSearch.value.toLowerCase()) ||
            d.type.toLowerCase().includes(definitionSearch.value.toLowerCase()) ||
            d.schedule.toLowerCase().includes(definitionSearch.value.toLowerCase()),
        )
      : reportsStore.definitions;
    return [...list].sort((a, b) => a.name.localeCompare(b.name));
  });

  // Filtered executions
  const filteredExecutions = computed(() => {
    if (!executionSearch.value.trim()) return reportsStore.executions;
    const query = executionSearch.value.toLowerCase();
    return reportsStore.executions.filter(
      (e) =>
        e.reportName.toLowerCase().includes(query) ||
        e.status.toLowerCase().includes(query) ||
        e.triggeredBy.toLowerCase().includes(query),
    );
  });

  // Export data for definitions (kept for parity; not currently rendered)
  const exportDefinitionsData = computed(() => {
    return filteredDefinitions.value.map((d) => ({
      name: d.name,
      type: REPORT_TYPE_LABELS[d.type]?.label ?? d.type,
      schedule: REPORT_SCHEDULE_LABELS[d.schedule].label,
      format: d.format.toUpperCase(),
      enabled: d.enabled ? 'Yes' : 'No',
      recipients: d.recipients.join('; '),
      createdAt: formatTimestamp(d.createdAt),
    }));
  });

  const exportDefinitionsColumns = [
    { key: 'name', title: 'Name' },
    { key: 'type', title: 'Type' },
    { key: 'schedule', title: 'Schedule' },
    { key: 'format', title: 'Format' },
    { key: 'enabled', title: 'Enabled' },
    { key: 'recipients', title: 'Recipients' },
    { key: 'createdAt', title: 'Created At' },
  ];

  // Definition table columns
  const definitionColumns = computed<Array<DataTableColumn<ReportDefinition> & { subtitle?: string }>>(() => [
    {
      title: t('reports.columns.name'),
      subtitle: t('reports.columns.sub.reportDefinition'),
      key: 'name',
      minWidth: 250,
      sorter: (a, b) => a.name.localeCompare(b.name),
      defaultSortOrder: 'ascend',
      render: (row) =>
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0, overflow: 'hidden' } }, [
          h(
            'div',
            {
              style: {
                fontWeight: 600,
                fontSize: '15px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              },
            },
            row.name,
          ),
          row.description
            ? h(
                'div',
                {
                  style: {
                    fontSize: '12px',
                    opacity: 0.6,
                    fontWeight: 400,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  },
                },
                row.description,
              )
            : null,
        ]),
    },
    {
      title: t('reports.columns.type'),
      subtitle: t('reports.columns.sub.reportCategory'),
      key: 'type',
      width: 180,
      sorter: (a, b) => a.type.localeCompare(b.type),
      render: (row) => {
        const typeMap: Record<ReportType, { type: 'info' | 'success' | 'warning' | 'default' | 'primary' }> = {
          comprehensive: { type: 'primary' },
          alerting: { type: 'warning' },
          reliability: { type: 'success' },
          utilization: { type: 'info' },
          uptime: { type: 'success' },
          user_management: { type: 'default' },
          observability: { type: 'info' },
          executive: { type: 'primary' },
        };
        const execTypeInfo = REPORT_TYPE_LABELS[row.type];
        return h(
          NTag,
          {
            type: typeMap[row.type]?.type ?? 'default',
            size: 'small',
            bordered: false,
          },
          () => execTypeInfo?.label ?? row.type,
        );
      },
    },
    {
      title: t('reports.columns.schedule'),
      subtitle: t('reports.columns.sub.cadence'),
      key: 'schedule',
      width: 120,
      sorter: (a, b) => a.schedule.localeCompare(b.schedule),
      render: (row) => {
        const scheduleMap: Record<ReportSchedule, { type: 'info' | 'success' | 'warning' | 'default' }> = {
          daily: { type: 'info' },
          weekly: { type: 'success' },
          monthly: { type: 'warning' },
          on_demand: { type: 'default' },
        };
        return h(
          NTag,
          {
            type: scheduleMap[row.schedule].type,
            size: 'small',
            bordered: false,
          },
          () => REPORT_SCHEDULE_LABELS[row.schedule].label,
        );
      },
    },
    {
      title: t('reports.columns.format'),
      subtitle: t('reports.columns.sub.output'),
      key: 'format',
      width: 90,
      sorter: (a, b) => a.format.localeCompare(b.format),
      render: (row) =>
        h(
          NTag,
          {
            size: 'small',
            bordered: false,
            style: 'text-transform: uppercase;',
          },
          () => row.format,
        ),
    },
    {
      title: t('reports.columns.enabled'),
      subtitle: t('reports.columns.sub.state'),
      key: 'enabled',
      width: 100,
      sorter: (a, b) => Number(a.enabled) - Number(b.enabled),
      render: (row) =>
        h(
          NTag,
          {
            type: row.enabled ? 'success' : 'default',
            size: 'small',
          },
          () => (row.enabled ? t('reports.enabled.yes') : t('reports.enabled.no')),
        ),
    },
    {
      title: t('reports.columns.created'),
      subtitle: t('reports.columns.sub.timestamp'),
      key: 'createdAt',
      width: 170,
      sorter: (a, b) => a.createdAt - b.createdAt,
      render: (row) => timeCell(row.createdAt),
    },
    createActionColumn<ReportDefinition>(
      [
        { key: 'run', icon: 'carbon:play', label: t('reports.actions.runNow') },
        { key: 'view', icon: 'carbon:magnify', label: t('reports.actions.view') },
        { key: 'edit', icon: 'carbon:edit', label: t('reports.actions.edit') },
        { key: 'duplicate', icon: 'carbon:copy', label: t('reports.actions.duplicate') },
        { key: 'toggle', icon: 'carbon:power', label: t('reports.actions.toggleStatus') },
        { key: 'delete', icon: 'carbon:trash-can', label: t('reports.actions.delete'), danger: true },
      ],
      (key, row) => {
        if (key === 'run') handleGenerate(row.id);
        else if (key === 'view') handlePreview(row);
        else if (key === 'edit') handleEdit(row);
        else if (key === 'duplicate') handleDuplicate(row);
        else if (key === 'toggle') handleToggleEnabled(row);
        else if (key === 'delete') handleDelete(row.id);
      },
    ),
  ]);

  // Execution table columns
  const executionColumns = computed<Array<DataTableColumn<ReportExecution> & { subtitle?: string }>>(() => [
    {
      title: t('reports.columns.report'),
      subtitle: t('reports.columns.sub.execution'),
      key: 'reportName',
      minWidth: 250,
      sorter: (a, b) => (a.reportName || '').localeCompare(b.reportName || ''),
      render: (row) => {
        const name =
          row.reportName ||
          reportsStore.definitions.find((d) => d.id === row.reportDefinitionId)?.name ||
          t('reports.executions.fallbackName', { id: row.id.slice(0, 8) });
        return h(
          'div',
          {
            style: {
              fontWeight: 600,
              fontSize: '14px',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            },
          },
          name,
        );
      },
    },
    {
      title: t('reports.columns.status'),
      subtitle: t('reports.columns.sub.outcome'),
      key: 'status',
      width: 120,
      sorter: (a, b) => a.status.localeCompare(b.status),
      render: (row) => {
        const statusMap: Record<ReportStatus, { type: 'success' | 'info' | 'warning' | 'error' }> = {
          completed: { type: 'success' },
          running: { type: 'info' },
          pending: { type: 'warning' },
          failed: { type: 'error' },
        };
        return h(
          NTag,
          {
            type: statusMap[row.status].type,
            size: 'small',
          },
          () => REPORT_STATUS_LABELS[row.status].label,
        );
      },
    },
    {
      title: t('reports.columns.period'),
      subtitle: t('reports.columns.sub.reportingWindow'),
      key: 'period',
      width: 420,
      sorter: (a, b) => new Date(a.periodStart).getTime() - new Date(b.periodStart).getTime(),
      render: (row) =>
        h(
          'span',
          { style: { fontSize: '13px', fontFamily: 'monospace' } },
          `${formatDateTime(row.periodStart)} - ${formatDateTime(row.periodEnd)}`,
        ),
    },
    {
      title: t('reports.columns.triggeredBy'),
      subtitle: t('reports.columns.sub.source'),
      key: 'triggeredBy',
      width: 130,
      sorter: (a, b) => a.triggeredBy.localeCompare(b.triggeredBy),
      render: (row) =>
        h(
          NTag,
          {
            type: row.triggeredBy.toLowerCase() === 'manual' ? 'default' : 'info',
            size: 'small',
            bordered: false,
            style: 'text-transform: capitalize;',
          },
          () => row.triggeredBy,
        ),
    },
    {
      title: t('reports.columns.duration'),
      subtitle: t('reports.columns.sub.runTime'),
      key: 'executionTimeMs',
      width: 150,
      sorter: (a, b) => (a.executionTimeMs ?? 0) - (b.executionTimeMs ?? 0),
      render: (row) =>
        h(
          'span',
          { style: { fontSize: '13px', fontFamily: 'monospace' } },
          row.executionTimeMs ? humanizeMetric(row.executionTimeMs, 'ms') : '-',
        ),
    },
    {
      title: t('reports.columns.started'),
      subtitle: t('reports.columns.sub.timestamp'),
      key: 'createdAt',
      width: 180,
      sorter: (a, b) => a.createdAt - b.createdAt,
      render: (row) => h('div', { style: { fontSize: '13px' } }, formatTimestamp(row.createdAt)),
    },
    {
      title: t('reports.columns.action'),
      key: 'actions',
      width: 70,
      fixed: 'right' as const,
      align: 'center' as const,
      render: (row) =>
        h(TfoTableActionMenu, {
          actions: [
            { key: 'view', label: t('reports.actions.viewDetails'), icon: 'carbon:magnify' },
            { type: 'divider' },
            { key: 'delete', label: t('reports.actions.delete'), icon: 'carbon:trash-can', danger: true },
          ],
          onAction: (key: string) => {
            if (key === 'view') viewExecution(row.id);
            else if (key === 'delete') handleDeleteExecution(row);
          },
        }),
    },
  ]);

  // Actions
  async function handleToggleEnabled(definition: ReportDefinition) {
    try {
      await reportsStore.updateDefinition(definition.id, {
        enabled: !definition.enabled,
      });
    } catch (e) {
      if (import.meta.env.DEV) console.error('Failed to toggle definition:', e);
    }
  }

  function handleDeleteExecution(execution: ReportExecution) {
    const name =
      execution.reportName ||
      reportsStore.definitions.find((d) => d.id === execution.reportDefinitionId)?.name ||
      t('reports.executions.fallbackName', { id: execution.id.slice(0, 8) });
    dialog.warning({
      title: t('reports.messages.deleteExecutionTitle'),
      content: t('reports.messages.deleteExecutionConfirm', { name }),
      positiveText: t('reports.actions.delete'),
      negativeText: t('common.cancel'),
      onPositiveClick: async () => {
        try {
          await reportsStore.deleteExecution(execution.id);
          message.success(t('reports.messages.executionDeleted'));
        } catch {
          message.error(t('reports.messages.executionDeleteFailed'));
        }
      },
    });
  }

  // Export functions
  function exportDefinitions(format: 'csv' | 'json') {
    const data = filteredDefinitions.value;

    if (format === 'csv') {
      const headers = [
        t('reports.columns.name'),
        t('reports.columns.type'),
        t('reports.columns.schedule'),
        t('reports.columns.format'),
        t('reports.columns.enabled'),
        t('reports.export.recipients'),
        t('reports.export.createdAt'),
      ];
      const rows = data.map((d) => [
        d.name,
        REPORT_TYPE_LABELS[d.type]?.label ?? d.type,
        REPORT_SCHEDULE_LABELS[d.schedule].label,
        d.format.toUpperCase(),
        d.enabled ? t('reports.enabled.yes') : t('reports.enabled.no'),
        d.recipients.join('; '),
        formatTimestamp(d.createdAt),
      ]);

      const csvContent = [
        headers.join(','),
        ...rows.map((row) => row.map((cell) => `"${cell}"`).join(',')),
      ].join('\n');

      downloadFile(csvContent, 'report-definitions.csv', 'text/csv');
    } else {
      const jsonContent = JSON.stringify(data, null, 2);
      downloadFile(jsonContent, 'report-definitions.json', 'application/json');
    }
  }

  function exportExecutions(format: 'csv' | 'json') {
    const data = filteredExecutions.value;

    if (format === 'csv') {
      const headers = [
        t('reports.export.reportName'),
        t('reports.columns.status'),
        t('reports.export.periodStart'),
        t('reports.export.periodEnd'),
        t('reports.columns.triggeredBy'),
        t('reports.export.executionTime'),
        t('reports.export.createdAt'),
      ];
      const rows = data.map((e) => [
        e.reportName,
        REPORT_STATUS_LABELS[e.status].label,
        formatDateTime(e.periodStart),
        formatDateTime(e.periodEnd),
        e.triggeredBy,
        e.executionTimeMs ? `${(e.executionTimeMs / 1000).toFixed(2)}s` : '-',
        formatTimestamp(e.createdAt),
      ]);

      const csvContent = [
        headers.join(','),
        ...rows.map((row) => row.map((cell) => `"${cell}"`).join(',')),
      ].join('\n');

      downloadFile(csvContent, 'report-executions.csv', 'text/csv');
    } else {
      const jsonContent = JSON.stringify(data, null, 2);
      downloadFile(jsonContent, 'report-executions.json', 'application/json');
    }
  }

  function downloadFile(content: string, filename: string, mimeType: string) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  async function handleGenerate(definitionId: string) {
    try {
      const execution = await reportsStore.generateReport(definitionId);
      router.push(`/reports/${execution.id}`);
    } catch (e) {
      if (import.meta.env.DEV) console.error('Failed to generate report:', e);
    }
  }

  function handleEdit(definition: ReportDefinition) {
    createForm.value = {
      name: definition.name,
      type: definition.type,
      schedule: definition.schedule,
      sections: definition.sections.filter((s) => s.enabled).map((s) => s.type),
      hour: definition.scheduleConfig.hour,
      timezone: definition.scheduleConfig.timezone,
      channelIds: [...definition.recipients],
      notificationChannelIds: [...(definition.notificationChannelIds ?? [])],
      format: definition.format,
    };
    editingDefinitionId.value = definition.id;
    activeReportTab.value = 'basic';
    showCreateModal.value = true;
  }

  function handleDuplicate(definition: ReportDefinition) {
    editingDefinitionId.value = null;
    activeReportTab.value = 'basic';
    createForm.value = {
      name: `${definition.name} (Copy)`,
      type: definition.type,
      schedule: definition.schedule,
      sections: definition.sections.filter((s) => s.enabled).map((s) => s.type),
      hour: definition.scheduleConfig.hour,
      timezone: definition.scheduleConfig.timezone,
      channelIds: [...definition.recipients],
      notificationChannelIds: [...(definition.notificationChannelIds ?? [])],
      format: definition.format,
    };
    showCreateModal.value = true;
  }

  async function handleDelete(definitionId: string) {
    try {
      await reportsStore.deleteDefinition(definitionId);
    } catch (e) {
      if (import.meta.env.DEV) console.error('Failed to delete definition:', e);
    }
  }

  function viewExecution(executionId: string) {
    router.push(`/reports/${executionId}`);
  }

  function openCreateModal() {
    editingDefinitionId.value = null;
    activeReportTab.value = 'basic';
    createForm.value = {
      name: '',
      type: 'comprehensive',
      schedule: 'weekly',
      sections: ['utilization', 'reliability', 'alerting', 'user_management'],
      hour: 8,
      timezone: 'UTC',
      channelIds: [],
      notificationChannelIds: [],
      format: 'pdf',
    };
    showCreateModal.value = true;
  }

  // ==================== Preview Report ====================
  const previewRef = ref<InstanceType<typeof ReportPreview> | null>(null);

  function handlePreview(definition: ReportDefinition) {
    previewRef.value?.setDefinition(definition.id);
    activeTab.value = 'preview';
  }

  function handlePreviewByName(name: string) {
    const def = reportsStore.definitions.find((d) => d.name === name);
    if (def) handlePreview(def);
  }

  async function handleSave() {
    if (!createForm.value.name.trim()) return;

    const sections: ReportSectionConfig[] = sectionOptions.value.map((opt) => ({
      type: opt.value as ReportSectionConfig['type'],
      enabled: createForm.value.sections.includes(opt.value),
      title: opt.label,
    }));

    const scheduleConfig: ScheduleConfig = {
      hour: createForm.value.hour,
      timezone: createForm.value.timezone,
    };

    try {
      if (editingDefinitionId.value) {
        await reportsStore.updateDefinition(editingDefinitionId.value, {
          name: createForm.value.name.trim(),
          sections,
          schedule: createForm.value.schedule,
          scheduleConfig,
          format: createForm.value.format,
          recipients: createForm.value.channelIds,
          notificationChannelIds: createForm.value.notificationChannelIds,
        });
      } else {
        const request: CreateReportDefinitionRequest = {
          name: createForm.value.name.trim(),
          type: createForm.value.type,
          sections,
          schedule: createForm.value.schedule,
          scheduleConfig,
          format: createForm.value.format,
          recipients: createForm.value.channelIds,
          notificationChannelIds: createForm.value.notificationChannelIds,
          enabled: true,
        };
        await reportsStore.createDefinition(request);
      }
      showCreateModal.value = false;
    } catch (e) {
      if (import.meta.env.DEV) console.error('Failed to save definition:', e);
    }
  }

  const reportsLoading = computed(() => reportsStore.loading);

  // Init
  onMounted(() => {
    reportsStore.fetchDefinitions();
    reportsStore.fetchExecutions();
    reportsStore.fetchStats();
    alertsStore.fetchChannels();
  });

  return {
    detailId,
    reportsStore,
    schedulePagination,
    executionPagination,
    emailChannelOptions,
    allChannelOptions,
    channelIconMap,
    renderChannelLabel,
    renderChannelTag,
    renderEmailChannelLabel,
    renderEmailChannelTag,
    formatDateTime,
    dayOfWeekLabels,
    computeNextRun,
    getLastExecutionLabel,
    scheduleSearch,
    filterType,
    filterSchedule,
    filterStatus,
    applyFilters,
    resetFilters,
    scheduledDefinitions,
    filteredSchedules,
    scheduleReadOnlyColumns,
    scheduleFilterStatus,
    scheduleFilterFrequency,
    scheduleFilterType,
    applyScheduleFilters,
    resetScheduleFilters,
    scheduleStatCards,
    scheduleTypeOptions,
    scheduleFrequencyOptions,
    scheduleStatusOptions,
    definitionSearch,
    executionSearch,
    activeTab,
    viewMode,
    executionViewMode,
    definitionsExpanded,
    executionsExpanded,
    activeReportTab,
    showCreateModal,
    createForm,
    editingDefinitionId,
    typeOptions,
    scheduleOptions,
    formatOptions,
    sectionOptions,
    timezoneOptions,
    statCards,
    reportsLoading,
    executionsChartOption,
    mostRunItems,
    healthDonutSegments,
    overviewBanner,
    filteredDefinitions,
    filteredExecutions,
    exportDefinitionsData,
    exportDefinitionsColumns,
    definitionColumns,
    executionColumns,
    handleToggleEnabled,
    handleDeleteExecution,
    exportDefinitions,
    exportExecutions,
    handleGenerate,
    handleEdit,
    handleDuplicate,
    handleDelete,
    viewExecution,
    openCreateModal,
    previewRef,
    handlePreview,
    handlePreviewByName,
    handleSave,
  };
}

export type ReportsState = ReturnType<typeof createReportsState>;

const REPORTS_STATE_KEY: InjectionKey<ReportsState> = Symbol('reportsState');

/**
 * Called once by index.vue to create and provide the shared reports state.
 */
export function useReportsState(): ReportsState {
  const state = createReportsState();
  provide(REPORTS_STATE_KEY, state);
  return state;
}

/**
 * Called by descendant components to consume the shared reports state.
 */
export function useReports(): ReportsState {
  const state = inject(REPORTS_STATE_KEY);
  if (!state) {
    throw new Error('useReports() must be called within a child of a component that called useReportsState()');
  }
  return state;
}
