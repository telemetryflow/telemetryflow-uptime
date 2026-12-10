<script setup lang="ts">
import { h } from 'vue';
import { useI18n } from 'vue-i18n';
import { useRouter } from 'vue-router';
import { Icon } from '@iconify/vue';
import type { DataTableColumn, SelectOption } from 'naive-ui';
import { NTag, NModal, NForm, useDialog, useMessage } from 'naive-ui';
import { TfoSelect, TfoButton, createActionColumn, timeCell } from "@/platform";
import TfoBadge from '@/platform/components/badges/TfoBadge.vue';
import { useReportsStore, useAlertsStore } from '@/store';
import { getChannelIcon } from '@/utils';
import ReportPreview from './ReportPreview.vue';
import TfoPageHeader from '@/platform/components/layout/TfoPageHeader.vue';
import type {
  ReportDefinition,
  ReportType,
  ReportSchedule,
  ReportSectionConfig,
  ScheduleConfig,
  UpdateReportDefinitionRequest,
  CreateReportDefinitionRequest,
} from '@/types/report';
import {
  REPORT_TYPE_LABELS,
  REPORT_SCHEDULE_LABELS,
} from '@/types/report';

const { t } = useI18n();
const router = useRouter();
const reportsStore = useReportsStore();
const alertsStore = useAlertsStore();
const dialog = useDialog();
const message = useMessage();

// ==================== Email Channels ====================

const emailChannelOptions = computed(() =>
  alertsStore.notificationChannels
    .filter((c: any) => c.type === 'email')
    .map((c: any) => ({
      label: c.enabled ? `${c.name}` : t('reports.channels.disabledLabel', { name: c.name }),
      value: c.id,
      icon: getChannelIcon('email'),
      disabled: !c.enabled,
      description: (c.config?.recipients as string[] | undefined)?.join(', ') ?? '',
    }))
);

// All channels (for notification channel dispatch: Slack, Discord, Teams, Webhook, etc.)
const allChannelOptions = computed(() =>
  alertsStore.notificationChannels
    .filter((c: any) => c.type !== 'email') // email covered by recipients above
    .map((c: any) => ({
      label: c.enabled ? `${c.name}` : t('reports.channels.disabledLabel', { name: c.name }),
      value: c.id,
      channelType: c.type,
      disabled: !c.enabled,
    }))
);

function renderChannelLabel(option: SelectOption & { channelType?: string }) {
  const iconMap: Record<string, string> = {
    slack: 'mdi:slack', discord: 'mdi:discord', msteams: 'simple-icons:microsoftteams',
    teams: 'simple-icons:microsoftteams', telegram: 'mdi:telegram', webhook: 'carbon:webhook',
    pagerduty: 'simple-icons:pagerduty', opsgenie: 'simple-icons:opsgenie',
    zoom: 'mdi:zoom', default: 'carbon:notification',
  };
  const icon = iconMap[option.channelType ?? 'default'] ?? iconMap['default'];
  return h('div', { style: 'display: flex; align-items: center; gap: 8px; padding: 2px 0' }, [
    h(Icon, { icon, width: 15, height: 15, style: 'flex-shrink:0; color: var(--n-text-color-3)' }),
    h('span', { style: 'font-size: 13px' }, option.label as string),
  ]);
}

function renderChannelTag({ option, handleClose }: { option: SelectOption & { channelType?: string }; handleClose: () => void }) {
  const iconMap: Record<string, string> = {
    slack: 'mdi:slack', discord: 'mdi:discord', msteams: 'simple-icons:microsoftteams',
    teams: 'simple-icons:microsoftteams', telegram: 'mdi:telegram', webhook: 'carbon:webhook',
    pagerduty: 'simple-icons:pagerduty', opsgenie: 'simple-icons:opsgenie',
    zoom: 'mdi:zoom', default: 'carbon:notification',
  };
  const icon = iconMap[option.channelType ?? 'default'] ?? iconMap['default'];
  return h(NTag, {
    closable: true, onClose: handleClose, size: 'small',
    style: 'display: inline-flex; align-items: center; gap: 4px; max-width: 240px;',
  }, {
    default: () => h('div', { style: 'display: flex; align-items: center; gap: 4px; overflow: hidden' }, [
      h(Icon, { icon, width: 12, height: 12, style: 'flex-shrink: 0; color: var(--n-text-color-3)' }),
      h('span', { style: 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px' }, option.label as string),
    ]),
  });
}

// Dropdown option: 2-line (name + email address)
function renderEmailChannelLabel(option: SelectOption & { icon?: string; description?: string }) {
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

// Selected tag: compact single-line (icon + name only)
function renderEmailChannelTag({ option, handleClose }: { option: SelectOption & { description?: string }; handleClose: () => void }) {
  return h(NTag, {
    closable: true,
    onClose: handleClose,
    size: 'small',
    style: 'display: inline-flex; align-items: center; gap: 4px; max-width: 240px;',
  }, {
    default: () => h('div', { style: 'display: flex; align-items: center; gap: 4px; overflow: hidden' }, [
      h(Icon, { icon: 'carbon:email', width: 12, height: 12, style: 'flex-shrink: 0; color: var(--n-text-color-3)' }),
      h('span', { style: 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px' }, option.label as string),
    ]),
  });
}

// ==================== View & Filters ====================

const viewMode = ref<'table' | 'grid'>('table');

// Filter bar state (TfoFilterSection)
const filterStatus = ref<string | null>(null);
const filterFrequency = ref<string | null>(null);
const filterType = ref<string | null>(null);

const filterStatusOptions = computed(() => [
  { label: t('reports.filter.statusEnabled'), value: 'enabled' },
  { label: t('reports.filter.statusDisabled'), value: 'disabled' },
]);
const filterFrequencyOptions = computed(() => [
  { label: t('reports.scheduleFreq.daily'), value: 'daily' },
  { label: t('reports.scheduleFreq.weekly'), value: 'weekly' },
  { label: t('reports.scheduleFreq.monthly'), value: 'monthly' },
]);
const filterTypeOptions = computed(() => [
  { label: t('reports.reportType.utilization'), value: 'utilization' },
  { label: t('reports.reportType.reliability'), value: 'reliability' },
  { label: t('reports.reportType.alerting'), value: 'alerting' },
  { label: t('reports.reportType.uptime'), value: 'uptime' },
  { label: t('reports.reportType.user_management'), value: 'user_management' },
  { label: t('reports.reportType.comprehensive'), value: 'comprehensive' },
]);

function applyFilters() {
  // Filters are reactive — filteredDefinitions already reacts to these refs.
  reportsStore.fetchDefinitions();
  reportsStore.fetchExecutions();
}

function refreshFilters() {
  filterStatus.value = null;
  filterFrequency.value = null;
  filterType.value = null;
  reportsStore.fetchDefinitions();
  reportsStore.fetchExecutions();
}

const formTabs = computed(() => [
  { key: 'basic', label: t('reports.form.tabs.basic'), icon: 'carbon:report' },
  { key: 'schedule', label: t('reports.form.tabs.schedule'), icon: 'carbon:calendar' },
  { key: 'content', label: t('reports.form.tabs.content'), icon: 'carbon:list-checked' },
  { key: 'delivery', label: t('reports.form.tabs.delivery'), icon: 'carbon:send-alt' },
]);

const formTabDescriptions = computed<Record<string, string>>(() => ({
  basic: t('reports.form.tabDescriptions.basic'),
  schedule: t('reports.form.tabDescriptions.schedule'),
  content: t('reports.form.tabDescriptions.content'),
  delivery: t('reports.form.tabDescriptions.delivery'),
}));

function scheduleBadgeVariant(schedule: string): 'info' | 'success' | 'warning' | 'default' {
  if (schedule === 'daily') return 'info';
  if (schedule === 'weekly') return 'success';
  if (schedule === 'monthly') return 'warning';
  return 'default';
}

function typeBadgeVariant(type: string): 'new' | 'warning' | 'success' | 'info' {
  if (type === 'comprehensive') return 'new';
  if (type === 'alerting') return 'warning';
  if (type === 'reliability') return 'success';
  return 'info';
}

// ==================== Day of Week Labels ====================

const dayOfWeekLabels = computed<Record<number, string>>(() => ({
  0: t('reports.dayOfWeek.sunday'), 1: t('reports.dayOfWeek.monday'), 2: t('reports.dayOfWeek.tuesday'), 3: t('reports.dayOfWeek.wednesday'),
  4: t('reports.dayOfWeek.thursday'), 5: t('reports.dayOfWeek.friday'), 6: t('reports.dayOfWeek.saturday'),
}));

// ==================== Filtered Data ====================

const scheduledDefinitions = computed(() =>
  reportsStore.definitions.filter((d) => d.schedule !== 'on_demand'),
);

const filteredDefinitions = computed(() => {
  const list = scheduledDefinitions.value.filter((d) => {
    if (filterStatus.value === 'enabled' && !d.enabled) return false;
    if (filterStatus.value === 'disabled' && d.enabled) return false;
    if (filterFrequency.value && d.schedule !== filterFrequency.value) return false;
    if (filterType.value && d.type !== filterType.value) return false;
    return true;
  });
  return [...list].sort((a, b) => a.name.localeCompare(b.name));
});

// ==================== Stat Panels (real schedule data) ====================

const scheduleStatCards = computed(() => {
  const all = scheduledDefinitions.value;
  const active = all.filter((d) => d.enabled).length;
  const paused = all.length - active;
  // "Due within 24h" = enabled daily schedules (guaranteed to run within a day).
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

// ==================== Helpers ====================

function computeNextRun(definition: ReportDefinition): string {
  const config = definition.scheduleConfig;
  const time = `${String(config.hour).padStart(2, '0')}:00`;
  if (definition.schedule === 'daily') {
    return t('reports.nextRun.daily', { time, tz: config.timezone });
  }
  if (definition.schedule === 'weekly') {
    const dayLabel = dayOfWeekLabels.value[config.dayOfWeek ?? 1] || t('reports.dayOfWeek.monday');
    return t('reports.nextRun.weekly', { day: dayLabel, time, tz: config.timezone });
  }
  if (definition.schedule === 'monthly') {
    const d = config.dayOfMonth ?? 1;
    const suffix = d === 1 ? 'st' : d === 2 ? 'nd' : d === 3 ? 'rd' : 'th';
    return t('reports.nextRun.monthly', { day: `${d}${suffix}`, time, tz: config.timezone });
  }
  return '-';
}

function getLastExecutionStatus(definitionId: string): string {
  const execs = reportsStore.executionsByDefinition[definitionId];
  if (!execs || execs.length === 0) return 'none';
  const sorted = [...execs].sort((a, b) => b.createdAt - a.createdAt);
  return sorted[0].status;
}

// ==================== CRUD Actions ====================

async function handleToggleEnabled(definition: ReportDefinition) {
  try {
    await reportsStore.updateDefinition(definition.id, { enabled: !definition.enabled });
    message.success(t('reports.schedule.messages.toggled', {
      name: definition.name,
      state: t(!definition.enabled ? 'reports.schedule.enabled' : 'reports.schedule.disabled'),
    }));
  } catch {
    message.error(t('reports.schedule.messages.updateFailed'));
  }
}

function handleDelete(definition: ReportDefinition) {
  dialog.warning({
    title: t('reports.schedule.deleteTitle'),
    content: t('reports.schedule.deleteConfirm', { name: definition.name }),
    positiveText: t('reports.actions.delete'),
    negativeText: t('common.cancel'),
    onPositiveClick: async () => {
      try {
        await reportsStore.deleteDefinition(definition.id);
        message.success(t('reports.schedule.messages.deleted', { name: definition.name }));
      } catch {
        message.error(t('reports.schedule.messages.deleteFailed'));
      }
    },
  });
}

// ==================== Edit Modal ====================

const showEditModal = ref(false);
const activeEditTab = ref<'basic' | 'schedule' | 'content' | 'delivery'>('basic');
const editingDefinition = ref<ReportDefinition | null>(null);

const editForm = ref<{
  name: string;
  description: string;
  type: ReportType;
  schedule: ReportSchedule;
  sections: string[];
  hour: number;
  timezone: string;
  dayOfWeek: number;
  dayOfMonth: number;
  channelIds: string[];
  notificationChannelIds: string[];
  format: string;
}>({
  name: '',
  description: '',
  type: 'comprehensive',
  schedule: 'weekly',
  sections: [],
  hour: 8,
  timezone: 'UTC',
  dayOfWeek: 1,
  dayOfMonth: 1,
  channelIds: [],
  notificationChannelIds: [],
  format: 'pdf',
});

const typeOptions = computed(() => [
  { label: t('reports.reportType.utilization'), value: 'utilization' },
  { label: t('reports.reportType.reliability'), value: 'reliability' },
  { label: t('reports.reportType.alerting'), value: 'alerting' },
  { label: t('reports.reportType.uptime'), value: 'uptime' },
  { label: t('reports.reportType.user_management'), value: 'user_management' },
  { label: t('reports.reportType.comprehensive'), value: 'comprehensive' },
]);

const scheduleOptions = computed(() => [
  { label: t('reports.scheduleFreq.daily'), value: 'daily' },
  { label: t('reports.scheduleFreq.weekly'), value: 'weekly' },
  { label: t('reports.scheduleFreq.monthly'), value: 'monthly' },
]);

const formatOptions = [
  { label: 'PDF', value: 'pdf' },
  { label: 'JSON', value: 'json' },
  { label: 'CSV', value: 'csv' },
  { label: 'HTML', value: 'html' },
  { label: 'DOCX', value: 'docx' },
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

const dayOfWeekOptions = computed(() => [
  { label: t('reports.dayOfWeek.sunday'), value: 0 },
  { label: t('reports.dayOfWeek.monday'), value: 1 },
  { label: t('reports.dayOfWeek.tuesday'), value: 2 },
  { label: t('reports.dayOfWeek.wednesday'), value: 3 },
  { label: t('reports.dayOfWeek.thursday'), value: 4 },
  { label: t('reports.dayOfWeek.friday'), value: 5 },
  { label: t('reports.dayOfWeek.saturday'), value: 6 },
]);

function openEditModal(definition: ReportDefinition) {
  editingDefinition.value = definition;
  activeEditTab.value = 'basic';
  editForm.value = {
    name: definition.name,
    description: definition.description ?? '',
    type: definition.type,
    schedule: definition.schedule as ReportSchedule,
    sections: definition.sections.map((s) => s.type),
    hour: definition.scheduleConfig.hour,
    timezone: definition.scheduleConfig.timezone,
    dayOfWeek: definition.scheduleConfig.dayOfWeek ?? 1,
    dayOfMonth: definition.scheduleConfig.dayOfMonth ?? 1,
    channelIds: [...definition.recipients],
    notificationChannelIds: [...(definition.notificationChannelIds ?? [])],
    format: definition.format,
  };
  showEditModal.value = true;
}

function closeEditModal() {
  showEditModal.value = false;
  editingDefinition.value = null;
}

async function handleSaveEdit() {
  if (!editingDefinition.value || !editForm.value.name.trim()) return;

  const scheduleConfig: ScheduleConfig = {
    hour: editForm.value.hour,
    timezone: editForm.value.timezone,
  };
  if (editForm.value.schedule === 'weekly') {
    scheduleConfig.dayOfWeek = editForm.value.dayOfWeek;
  }
  if (editForm.value.schedule === 'monthly') {
    scheduleConfig.dayOfMonth = editForm.value.dayOfMonth;
  }

  const sections: ReportSectionConfig[] = editForm.value.sections.map((s) => ({
    type: s as ReportSectionConfig['type'],
    enabled: true,
    title: sectionOptions.value.find((o) => o.value === s)?.label ?? s,
  }));

  const payload: UpdateReportDefinitionRequest = {
    name: editForm.value.name.trim(),
    description: editForm.value.description || undefined,
    schedule: editForm.value.schedule,
    scheduleConfig,
    sections,
    format: editForm.value.format,
    recipients: editForm.value.channelIds,
    notificationChannelIds: editForm.value.notificationChannelIds,
  };

  try {
    await reportsStore.updateDefinition(editingDefinition.value.id, payload);
    message.success(t('reports.schedule.messages.updated'));
    closeEditModal();
  } catch {
    message.error(t('reports.schedule.messages.updateFailed'));
  }
}

function toggleSection(val: string) {
  const idx = editForm.value.sections.indexOf(val);
  if (idx >= 0) editForm.value.sections.splice(idx, 1);
  else editForm.value.sections.push(val);
}

// ==================== Create Modal ====================

const showCreateModal = ref(false);
const activeCreateTab = ref<'basic' | 'schedule' | 'content' | 'delivery'>('basic');

const createForm = ref<{
  name: string;
  description: string;
  type: ReportType;
  schedule: ReportSchedule;
  sections: string[];
  hour: number;
  timezone: string;
  dayOfWeek: number;
  dayOfMonth: number;
  channelIds: string[];
  notificationChannelIds: string[];
  format: string;
}>({
  name: '',
  description: '',
  type: 'comprehensive',
  schedule: 'weekly',
  sections: [],
  hour: 8,
  timezone: 'UTC',
  dayOfWeek: 1,
  dayOfMonth: 1,
  channelIds: [],
  notificationChannelIds: [],
  format: 'pdf',
});

function openCreateModal() {
  createForm.value = {
    name: '',
    description: '',
    type: 'comprehensive',
    schedule: 'weekly',
    sections: [],
    hour: 8,
    timezone: 'UTC',
    dayOfWeek: 1,
    dayOfMonth: 1,
    channelIds: [],
    notificationChannelIds: [],
    format: 'pdf',
  };
  activeCreateTab.value = 'basic';
  showCreateModal.value = true;
}

function closeCreateModal() {
  showCreateModal.value = false;
}

function toggleCreateSection(val: string) {
  const idx = createForm.value.sections.indexOf(val);
  if (idx >= 0) createForm.value.sections.splice(idx, 1);
  else createForm.value.sections.push(val);
}

async function handleSaveCreate() {
  if (!createForm.value.name.trim()) return;

  const scheduleConfig: ScheduleConfig = {
    hour: createForm.value.hour,
    timezone: createForm.value.timezone,
  };
  if (createForm.value.schedule === 'weekly') scheduleConfig.dayOfWeek = createForm.value.dayOfWeek;
  if (createForm.value.schedule === 'monthly') scheduleConfig.dayOfMonth = createForm.value.dayOfMonth;

  const sections: ReportSectionConfig[] = createForm.value.sections.map((s) => ({
    type: s as ReportSectionConfig['type'],
    enabled: true,
    title: sectionOptions.value.find((o) => o.value === s)?.label ?? s,
  }));

  const payload: CreateReportDefinitionRequest = {
    name: createForm.value.name.trim(),
    description: createForm.value.description || undefined,
    type: createForm.value.type,
    sections,
    schedule: createForm.value.schedule,
    scheduleConfig,
    format: createForm.value.format,
    recipients: createForm.value.channelIds,
    notificationChannelIds: createForm.value.notificationChannelIds,
    enabled: true,
  };

  try {
    await reportsStore.createDefinition(payload);
    message.success(t('reports.schedule.messages.created'));
    closeCreateModal();
  } catch {
    message.error(t('reports.schedule.messages.createFailed'));
  }
}

// ==================== Preview Modal ====================

const showPreviewModal = ref(false);
const previewDefinitionId = ref<string | null>(null);

function openPreview(definition: ReportDefinition) {
  previewDefinitionId.value = definition.id;
  showPreviewModal.value = true;
}

// ==================== Execute (Ad-hoc Run) ====================

const executingIds = ref<Set<string>>(new Set());

async function handleExecute(definition: ReportDefinition) {
  executingIds.value = new Set([...executingIds.value, definition.id]);
  const loadingMsg = message.loading(t('reports.schedule.messages.executing', { name: definition.name }), { duration: 0 });
  try {
    await reportsStore.generateReport(definition.id);
    await reportsStore.fetchExecutions();
    loadingMsg.destroy();
    message.success(t('reports.schedule.messages.executed', { name: definition.name }));
    previewDefinitionId.value = definition.id;
    showPreviewModal.value = true;
  } catch {
    loadingMsg.destroy();
    message.error(t('reports.schedule.messages.executeFailed', { name: definition.name }));
  } finally {
    const next = new Set(executingIds.value);
    next.delete(definition.id);
    executingIds.value = next;
  }
}

// ==================== Table Columns ====================

const columns = computed<Array<DataTableColumn<ReportDefinition> & { subtitle?: string }>>(() => [
  {
    title: t('reports.columns.name'),
    subtitle: t('reports.columns.sub.scheduledReport'),
    key: 'name',
    minWidth: 260,
    sorter: (a, b) => a.name.localeCompare(b.name),
    defaultSortOrder: 'ascend',
    render: (row) =>
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '4px', minWidth: 0, overflow: 'hidden' } }, [
        h('div', {
          style: { fontWeight: 600, fontSize: '14px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
        }, row.name),
        row.description
          ? h('div', {
              style: { fontSize: '12px', opacity: 0.6, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
            }, row.description)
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
      const typeMap: Record<ReportType, 'info' | 'success' | 'warning' | 'default' | 'new'> = {
        comprehensive: 'new',
        alerting: 'warning',
        reliability: 'success',
        utilization: 'info',
        uptime: 'success',
        user_management: 'default',
        observability: 'info',
        executive: 'new',
      };
      const typeInfo = REPORT_TYPE_LABELS[row.type];
      return h(TfoBadge, { variant: typeMap[row.type] ?? 'default' },
        () => typeInfo?.label ?? row.type);
    },
  },
  {
    title: t('reports.columns.schedule'),
    subtitle: t('reports.columns.sub.cadence'),
    key: 'schedule',
    width: 120,
    sorter: (a, b) => a.schedule.localeCompare(b.schedule),
    render: (row) => {
      const schedMap: Record<ReportSchedule, 'info' | 'success' | 'warning' | 'default'> = {
        daily: 'info', weekly: 'success', monthly: 'warning', on_demand: 'default',
      };
      return h(TfoBadge, { variant: schedMap[row.schedule] ?? 'default' },
        () => REPORT_SCHEDULE_LABELS[row.schedule]?.label ?? row.schedule);
    },
  },
  {
    title: t('reports.columns.nextRun'),
    subtitle: t('reports.columns.sub.upcoming'),
    key: 'nextRun',
    width: 260,
    ellipsis: { tooltip: true },
    render: (row) =>
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', minWidth: 0, overflow: 'hidden' } }, [
        h(Icon, { icon: 'carbon:calendar', style: { fontSize: '14px', color: 'var(--n-text-color-3)', flexShrink: 0 } }),
        h('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', minWidth: 0 } }, computeNextRun(row)),
      ]),
  },
  {
    title: t('reports.columns.lastExecution'),
    subtitle: t('reports.columns.sub.recentOutcome'),
    key: 'lastExecution',
    width: 150,
    render: (row) => {
      const status = getLastExecutionStatus(row.id);
      const statusMap: Record<string, { type: 'success' | 'info' | 'warning' | 'error' | 'default'; label: string }> = {
        completed: { type: 'success', label: t('reports.executionStatus.completed') },
        running: { type: 'info', label: t('reports.executionStatus.running') },
        pending: { type: 'warning', label: t('reports.executionStatus.pending') },
        failed: { type: 'error', label: t('reports.executionStatus.failed') },
        none: { type: 'default', label: t('reports.executionStatus.none') },
      };
      const cfg = statusMap[status] || statusMap.none;
      return h(TfoBadge, { variant: cfg.type }, () => cfg.label);
    },
  },
  {
    title: t('reports.columns.status'),
    subtitle: t('reports.columns.sub.state'),
    key: 'status',
    width: 110,
    align: 'center',
    sorter: (a, b) => (a.enabled === b.enabled ? 0 : a.enabled ? -1 : 1),
    render: (row) =>
      h(TfoBadge, { variant: row.enabled ? 'success' : 'default' },
        () => row.enabled ? t('reports.scheduleStatus.active') : t('reports.scheduleStatus.paused')),
  },
  {
    title: t('reports.columns.created'),
    subtitle: t('reports.columns.sub.timestamp'),
    key: 'createdAt',
    width: 170,
    ellipsis: { tooltip: true },
    sorter: (a, b) => a.createdAt - b.createdAt,
    render: (row) => timeCell(row.createdAt),
  },
  createActionColumn<ReportDefinition>(
    [
      { key: 'run', icon: 'carbon:play', label: t('reports.actions.runNow') },
      { key: 'view', icon: 'carbon:magnify', label: t('reports.actions.preview') },
      { key: 'edit', icon: 'carbon:edit', label: t('reports.actions.edit') },
      { key: 'toggle', icon: 'carbon:power', label: t('reports.actions.toggleStatus') },
      { key: 'delete', icon: 'carbon:trash-can', label: t('reports.actions.delete'), danger: true },
    ],
    (key, row) => {
      if (key === 'run') handleExecute(row);
      else if (key === 'view') openPreview(row);
      else if (key === 'edit') openEditModal(row);
      else if (key === 'toggle') handleToggleEnabled(row);
      else if (key === 'delete') handleDelete(row);
    },
  ),
]);

// Real sum of column widths → adaptive x-scroll (only scrolls when narrower).
const scheduleScrollX = 260 + 160 + 120 + 260 + 150 + 110 + 170 + 80;

// ==================== Init ====================

onMounted(() => {
  reportsStore.fetchDefinitions();
  reportsStore.fetchExecutions();
  alertsStore.fetchChannels();
});
</script>

<template>
  <div class="reports-page">
    <!-- Page Header -->
    <TfoPageHeader
      :title="t('reports.schedule.pageTitle')"
      :subtitle="t('reports.schedule.pageSubtitle')"
      icon="carbon:time"
    >
      <template #actions>
        <div class="tfo-badge-row">
          <TfoButton
            :variant="viewMode === 'grid' ? 'primary' : 'secondary'"
            size="sm"
            @click="viewMode = 'grid'"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:grid" />
            </template>
            {{ t('reports.view.grid') }}
          </TfoButton>
          <TfoButton
            :variant="viewMode === 'table' ? 'primary' : 'secondary'"
            size="sm"
            @click="viewMode = 'table'"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:list" />
            </template>
            {{ t('reports.view.table') }}
          </TfoButton>
        </div>
        <TfoButton
          variant="primary"
          @click="openCreateModal"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:add" />
          </template>
          {{ t('reports.schedule.newSchedule') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <!-- Stat Panel Row (real schedule data) -->
    <div class="grid grid--stats">
      <TfoStatCard
        v-for="(card, index) in scheduleStatCards"
        :key="index"
        v-bind="card"
      />
    </div>

    <!-- Filters -->
    <TfoFilterSection
      :title="t('reports.scheduleFilter.title')"
      icon="filter"
      collapsible
    >
      <template #actions>
        <TfoBadge :variant="filteredDefinitions.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredDefinitions.length }}</span>
          / {{ scheduledDefinitions.length }}
        </TfoBadge>
        <div class="filter-buttons">
          <TfoButton
            variant="primary"
            size="sm"
            @click="applyFilters"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:checkmark" />
            </template>
            {{ t('common.apply') }}
          </TfoButton>
          <TfoButton
            variant="ghost"
            size="sm"
            @click="refreshFilters"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:restart" />
            </template>
            {{ t('common.refresh') }}
          </TfoButton>
        </div>
      </template>

      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:status-change" /> {{ t('reports.filter.status') }}</label>
          <TfoSelect
            v-model:value="filterStatus"
            :options="filterStatusOptions"
            :placeholder="t('reports.filter.allStatuses')"
            size="small"
            class="filter-select"
            clearable
          />
        </div>
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:calendar" /> {{ t('reports.scheduleFilter.frequency') }}</label>
          <TfoSelect
            v-model:value="filterFrequency"
            :options="filterFrequencyOptions"
            :placeholder="t('reports.filter.allSchedules')"
            size="small"
            class="filter-select"
            clearable
          />
        </div>
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:report" /> {{ t('reports.filter.type') }}</label>
          <TfoSelect
            v-model:value="filterType"
            :options="filterTypeOptions"
            :placeholder="t('reports.filter.allTypes')"
            size="small"
            class="filter-select"
            clearable
          />
        </div>
      </div>
    </TfoFilterSection>

    <!-- Empty state -->
    <TfoEmptyState
      v-if="filteredDefinitions.length === 0"
      icon="carbon:time"
      :title="t('reports.schedule.emptyTitle')"
      :body="t('reports.schedules.empty.description')"
    >
      <template #actions>
        <TfoButton
          variant="primary"
          @click="$router.push('/reports')"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:add" />
          </template>
          {{ t('reports.schedule.createScheduled') }}
        </TfoButton>
      </template>
    </TfoEmptyState>

    <!-- Grid View -->
    <div
      v-else-if="viewMode === 'grid'"
      class="grid grid--3"
    >
      <TfoCard
        v-for="def in filteredDefinitions"
        :key="def.id"
        :title="def.name"
        icon="carbon:time"
      >
        <template #actions>
          <TfoBadge :variant="def.enabled ? 'success' : 'default'">
            {{ def.enabled ? t('reports.scheduleStatus.active') : t('reports.scheduleStatus.paused') }}
          </TfoBadge>
        </template>

        <p class="text-muted">
          {{ def.description || t('reports.schedule.noDescription') }}
        </p>

        <div class="tfo-badge-row">
          <TfoBadge :variant="typeBadgeVariant(def.type)">
            {{ REPORT_TYPE_LABELS[def.type]?.label ?? def.type }}
          </TfoBadge>
          <TfoBadge :variant="scheduleBadgeVariant(def.schedule)">
            {{ REPORT_SCHEDULE_LABELS[def.schedule]?.label ?? def.schedule }}
          </TfoBadge>
        </div>

        <div class="tfo-badge-row text-muted">
          <TfoIcon icon="carbon:calendar" />
          <span>{{ computeNextRun(def) }}</span>
        </div>

        <template #foot>
          <div class="tfo-badge-row">
            <TfoButton
              variant="ghost"
              size="sm"
              @click="handleToggleEnabled(def)"
            >
              <template #icon-left>
                <TfoIcon :icon="def.enabled ? 'carbon:pause' : 'carbon:play'" />
              </template>
              {{ def.enabled ? t('reports.actions.disable') : t('reports.actions.enable') }}
            </TfoButton>
            <TfoButton
              variant="ghost"
              size="sm"
              @click="openEditModal(def)"
            >
              <template #icon-left>
                <TfoIcon icon="carbon:edit" />
              </template>
              {{ t('reports.actions.edit') }}
            </TfoButton>
            <TfoButton
              variant="ghost"
              size="sm"
              @click="openPreview(def)"
            >
              <template #icon-left>
                <TfoIcon icon="carbon:magnify" />
              </template>
              {{ t('reports.actions.preview') }}
            </TfoButton>
            <TfoButton
              variant="danger"
              size="sm"
              @click="handleDelete(def)"
            >
              <template #icon-left>
                <TfoIcon icon="carbon:trash-can" />
              </template>
              {{ t('reports.actions.delete') }}
            </TfoButton>
          </div>
        </template>
      </TfoCard>
    </div>

    <!-- Table View -->
    <TfoDataTable
      v-else
      :title="t('reports.schedules.title')"
      :subtitle="t('reports.schedule.pageSubtitle')"
      icon="carbon:time"
      :columns="columns"
      :data="filteredDefinitions"
      :row-key="(row: ReportDefinition) => row.id"
      :scroll-x="scheduleScrollX"
      size="small"
      show-count
      :count-label="t('reports.schedules.countLabel')"
      searchable
      :search-placeholder="t('reports.schedules.searchPlaceholder')"
      exportable
      export-filename="report-schedules"
      empty-icon="carbon:time"
      :empty-title="t('reports.schedules.empty.title')"
      :empty-description="t('reports.schedules.empty.description')"
    />

    <!-- ==================== Create Modal ==================== -->
    <NModal
      :show="showCreateModal"
      preset="card"
      :title="t('reports.schedule.newSchedule')"
      :style="{ maxWidth: '860px', width: '95vw' }"
      :mask-closable="false"
      :close-on-esc="false"
      closable
      @update:show="(v: boolean) => { if (!v) closeCreateModal() }"
      @close="closeCreateModal"
    >
      <NForm label-placement="top">
      <TfoVerticalTabs
        v-model="activeCreateTab"
        :key="`create-${showCreateModal}`"
        :tabs="formTabs"
        :descriptions="formTabDescriptions"
        boxed
      >
        <template #basic>
            <TfoFormItem
              :label="t('reports.form.fields.name')"
              required
            >
              <TfoTextInput
                v-model:value="createForm.name"
                :placeholder="t('reports.form.fields.namePlaceholder')"
                size="medium"
              />
            </TfoFormItem>
            <TfoFormItem :label="t('reports.form.fields.description')">
              <TfoTextInput
                v-model:value="createForm.description"
                type="textarea"
                :rows="2"
                :placeholder="t('reports.form.fields.descriptionPlaceholder')"
                size="medium"
              />
            </TfoFormItem>
            <TfoFormItem :label="t('reports.form.fields.type')">
              <TfoSelect
                v-model:value="createForm.type"
                :options="typeOptions"
                size="medium"
              />
            </TfoFormItem>

        </template>

        <template #schedule>

            <TfoFormItem :label="t('reports.form.fields.frequency')">
              <TfoSelect
                v-model:value="createForm.schedule"
                :options="scheduleOptions"
                size="medium"
              />
            </TfoFormItem>
            <div class="grid grid--2">
              <TfoFormItem
                v-if="createForm.schedule === 'weekly'"
                :label="t('reports.form.fields.dayOfWeek')"
              >
                <TfoSelect
                  v-model:value="createForm.dayOfWeek"
                  :options="dayOfWeekOptions"
                  size="medium"
                />
              </TfoFormItem>
              <TfoFormItem
                v-if="createForm.schedule === 'monthly'"
                :label="t('reports.form.fields.dayOfMonth')"
              >
                <TfoInputNumber
                  v-model:value="createForm.dayOfMonth"
                  :min="1"
                  :max="28"
                  style="width: 100%"
                  size="medium"
                />
              </TfoFormItem>
              <TfoFormItem :label="t('reports.form.fields.hourRange')">
                <TfoInputNumber
                  v-model:value="createForm.hour"
                  :min="0"
                  :max="23"
                  style="width: 100%"
                  size="medium"
                />
              </TfoFormItem>
              <TfoFormItem :label="t('reports.form.fields.timezone')">
                <TfoSelect
                  v-model:value="createForm.timezone"
                  :options="timezoneOptions"
                  size="medium"
                />
              </TfoFormItem>
            </div>
            <n-alert
              type="info"
              :show-icon="true"
              :bordered="false"
            >
              {{ t('reports.form.schedulePreview.runs') }}
              <strong>{{ scheduleOptions.find((o) => o.value === createForm.schedule)?.label }}</strong>
              {{ t('reports.form.schedulePreview.at') }} <strong>{{ String(createForm.hour).padStart(2, '0') }}:00</strong>
              <strong>{{ createForm.timezone }}</strong>
            </n-alert>

        </template>

        <template #content>

            <TfoFormItem :label="t('reports.form.fields.sections')">
              <TfoSelect
                v-model:value="createForm.sections"
                :options="sectionOptions"
                multiple
                clearable
                :placeholder="t('reports.form.fields.sectionsPlaceholder')"
                size="medium"
              />
            </TfoFormItem>
            <TfoFormItem :label="t('reports.form.fields.format')">
              <TfoSelect
                v-model:value="createForm.format"
                :options="formatOptions"
                size="medium"
              />
            </TfoFormItem>

        </template>

        <template #delivery>

            <TfoFormItem :label="t('reports.form.fields.emailChannels')">
              <TfoSelect
                v-if="emailChannelOptions.length > 0"
                v-model:value="createForm.channelIds"
                :options="emailChannelOptions"
                :render-label="renderEmailChannelLabel"
                :render-tag="renderEmailChannelTag"
                multiple
                clearable
                :placeholder="t('reports.form.fields.emailChannelsPlaceholder')"
                size="medium"
              />
              <n-alert
                v-else
                type="warning"
                :show-icon="true"
              >
                {{ t('reports.form.noEmailChannels.before') }}
                <strong>{{ t('reports.form.channelSettingsPath') }}</strong> {{ t('reports.form.noEmailChannels.after') }}
              </n-alert>
            </TfoFormItem>
            <TfoFormItem :label="t('reports.form.fields.otherChannels')">
              <TfoSelect
                v-if="allChannelOptions.length > 0"
                v-model:value="createForm.notificationChannelIds"
                :options="allChannelOptions"
                :render-label="renderChannelLabel"
                :render-tag="renderChannelTag"
                multiple
                clearable
                :placeholder="t('reports.form.fields.otherChannelsPlaceholder')"
                size="medium"
              />
              <n-alert
                v-else
                type="info"
                :show-icon="true"
              >
                {{ t('reports.schedule.noOtherChannels.before') }}
                <strong>{{ t('reports.form.channelSettingsPath') }}</strong>.
              </n-alert>
            </TfoFormItem>
            <n-alert
              type="info"
              :show-icon="true"
              :bordered="false"
            >
              {{ t('reports.form.deliveryHint') }}
            </n-alert>

        </template>
      </TfoVerticalTabs>
      </NForm>

      <template #footer>
        <div class="tfo-modal-footer">
          <TfoButton
            variant="ghost"
            @click="closeCreateModal"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:close" />
            </template>
            {{ t('common.cancel') }}
          </TfoButton>
          <TfoButton
            variant="primary"
            :disabled="!createForm.name.trim() || reportsStore.loading"
            @click="handleSaveCreate"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:add" />
            </template>
            {{ t('reports.schedule.createSchedule') }}
          </TfoButton>
        </div>
      </template>
    </NModal>

    <!-- ==================== Edit Modal ==================== -->
    <NModal
      :show="showEditModal"
      preset="card"
      :title="t('reports.schedule.editSchedule')"
      :style="{ maxWidth: '860px', width: '95vw' }"
      :mask-closable="false"
      :close-on-esc="false"
      closable
      @update:show="(v: boolean) => { if (!v) closeEditModal() }"
      @close="closeEditModal"
    >
      <NForm label-placement="top">
      <TfoVerticalTabs
        v-model="activeEditTab"
        :key="`edit-${showEditModal}`"
        :tabs="formTabs"
        :descriptions="formTabDescriptions"
        boxed
      >
        <template #basic>

            <TfoFormItem
              :label="t('reports.form.fields.name')"
              required
            >
              <TfoTextInput
                v-model:value="editForm.name"
                :placeholder="t('reports.form.fields.namePlaceholder')"
                size="medium"
              />
            </TfoFormItem>
            <TfoFormItem :label="t('reports.form.fields.description')">
              <TfoTextInput
                v-model:value="editForm.description"
                type="textarea"
                :rows="2"
                :placeholder="t('reports.form.fields.descriptionPlaceholder')"
                size="medium"
              />
            </TfoFormItem>
            <TfoFormItem :label="t('reports.form.fields.type')">
              <TfoSelect
                v-model:value="editForm.type"
                :options="typeOptions"
                size="medium"
                disabled
              />
            </TfoFormItem>

        </template>

        <template #schedule>

            <TfoFormItem :label="t('reports.form.fields.frequency')">
              <TfoSelect
                v-model:value="editForm.schedule"
                :options="scheduleOptions"
                size="medium"
              />
            </TfoFormItem>
            <div class="grid grid--2">
              <TfoFormItem
                v-if="editForm.schedule === 'weekly'"
                :label="t('reports.form.fields.dayOfWeek')"
              >
                <TfoSelect
                  v-model:value="editForm.dayOfWeek"
                  :options="dayOfWeekOptions"
                  size="medium"
                />
              </TfoFormItem>
              <TfoFormItem
                v-if="editForm.schedule === 'monthly'"
                :label="t('reports.form.fields.dayOfMonth')"
              >
                <TfoInputNumber
                  v-model:value="editForm.dayOfMonth"
                  :min="1"
                  :max="28"
                  style="width: 100%"
                  size="medium"
                />
              </TfoFormItem>
              <TfoFormItem :label="t('reports.form.fields.hourRange')">
                <TfoInputNumber
                  v-model:value="editForm.hour"
                  :min="0"
                  :max="23"
                  style="width: 100%"
                  size="medium"
                />
              </TfoFormItem>
              <TfoFormItem :label="t('reports.form.fields.timezone')">
                <TfoSelect
                  v-model:value="editForm.timezone"
                  :options="timezoneOptions"
                  size="medium"
                />
              </TfoFormItem>
            </div>
            <n-alert
              type="info"
              :show-icon="true"
              :bordered="false"
            >
              {{ t('reports.form.schedulePreview.runs') }}
              <strong>{{ scheduleOptions.find((o) => o.value === editForm.schedule)?.label }}</strong>
              {{ t('reports.form.schedulePreview.at') }} <strong>{{ String(editForm.hour).padStart(2, '0') }}:00</strong>
              <strong>{{ editForm.timezone }}</strong>
            </n-alert>

        </template>

        <template #content>

            <TfoFormItem :label="t('reports.form.fields.sections')">
              <TfoSelect
                v-model:value="editForm.sections"
                :options="sectionOptions"
                multiple
                clearable
                :placeholder="t('reports.form.fields.sectionsPlaceholder')"
                size="medium"
              />
            </TfoFormItem>
            <TfoFormItem :label="t('reports.form.fields.format')">
              <TfoSelect
                v-model:value="editForm.format"
                :options="formatOptions"
                size="medium"
              />
            </TfoFormItem>

        </template>

        <template #delivery>

            <TfoFormItem :label="t('reports.form.fields.emailChannels')">
              <TfoSelect
                v-if="emailChannelOptions.length > 0"
                v-model:value="editForm.channelIds"
                :options="emailChannelOptions"
                :render-label="renderEmailChannelLabel"
                :render-tag="renderEmailChannelTag"
                multiple
                clearable
                :placeholder="t('reports.form.fields.emailChannelsPlaceholder')"
                size="medium"
              />
              <n-alert
                v-else
                type="warning"
                :show-icon="true"
              >
                {{ t('reports.form.noEmailChannels.before') }}
                <strong>{{ t('reports.form.channelSettingsPath') }}</strong> {{ t('reports.form.noEmailChannels.after') }}
              </n-alert>
            </TfoFormItem>
            <TfoFormItem :label="t('reports.form.fields.otherChannels')">
              <TfoSelect
                v-if="allChannelOptions.length > 0"
                v-model:value="editForm.notificationChannelIds"
                :options="allChannelOptions"
                :render-label="renderChannelLabel"
                :render-tag="renderChannelTag"
                multiple
                clearable
                :placeholder="t('reports.form.fields.otherChannelsPlaceholder')"
                size="medium"
              />
              <n-alert
                v-else
                type="info"
                :show-icon="true"
              >
                {{ t('reports.schedule.noOtherChannels.before') }}
                <strong>{{ t('reports.form.channelSettingsPath') }}</strong>.
              </n-alert>
            </TfoFormItem>
            <n-alert
              type="info"
              :show-icon="true"
              :bordered="false"
            >
              {{ t('reports.form.deliveryHint') }}
            </n-alert>

        </template>
      </TfoVerticalTabs>
      </NForm>

      <template #footer>
        <div class="tfo-modal-footer">
          <TfoButton
            variant="ghost"
            @click="closeEditModal"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:close" />
            </template>
            {{ t('common.cancel') }}
          </TfoButton>
          <TfoButton
            variant="primary"
            :disabled="!editForm.name.trim() || reportsStore.loading"
            @click="handleSaveEdit"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:save" />
            </template>
            {{ t('common.saveChanges') }}
          </TfoButton>
        </div>
      </template>
    </NModal>

    <!-- ==================== Preview Modal ==================== -->
    <TfoModal
      v-model:show="showPreviewModal"
      preset="card"
      :title="t('reports.schedule.reportPreview')"
      width="min(960px, 95vw)"
      :mask-closable="true"
      closable
      @close="showPreviewModal = false"
    >
      <ReportPreview
        v-if="showPreviewModal"
        :initial-definition-id="previewDefinitionId ?? undefined"
      />
    </TfoModal>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/reports/reports-page.scss"></style>
