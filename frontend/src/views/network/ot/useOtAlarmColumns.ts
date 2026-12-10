import { h, computed, type ComputedRef } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import TfoBadge from '@/platform/components/badges/TfoBadge.vue';
import { timeCell } from '@/platform';
import type { OtmAlarm } from '@/api/ot-monitoring';
import { SEVERITY_VARIANT, ALARM_STATE_VARIANT, purdueVariant } from './otmFormat';

export type OtmColumn = DataTableColumns<OtmAlarm>[number] & { subtitle?: string };

/**
 * OT Alarm Console datatable columns (datatableId: OTM30004). Shared by the
 * overview recent-alarms table and the full Alarm Console page.
 */
export function useOtAlarmColumns(
  t: (key: string, named?: Record<string, unknown>) => string,
): ComputedRef<OtmColumn[]> {
  return computed<OtmColumn[]>(() => [
    {
      title: t('network.ot.alarms.col.time'),
      subtitle: t('network.ot.alarms.col.timeSub'),
      key: 'timestamp',
      width: 190,
      sorter: (a, b) => a.timestamp.localeCompare(b.timestamp),
      render: (row) => timeCell(row.timestamp),
    },
    {
      title: t('network.ot.alarms.col.severity'),
      subtitle: t('network.ot.alarms.col.severitySub'),
      key: 'severity',
      width: 120,
      align: 'center',
      sorter: (a, b) => a.severity.localeCompare(b.severity),
      render: (row) =>
        h(
          TfoBadge,
          { variant: SEVERITY_VARIANT[row.severity] ?? 'default' },
          { default: () => t(`network.ot.severity.${row.severity}`) },
        ),
    },
    {
      title: t('network.ot.alarms.col.device'),
      subtitle: t('network.ot.alarms.col.deviceSub'),
      key: 'deviceName',
      minWidth: 180,
      render: (row) =>
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px' } }, [
          h('span', { style: { fontWeight: 600, fontSize: '0.8125rem' } }, row.deviceName),
          h(
            'span',
            { style: { fontSize: '0.6875rem', color: 'var(--n-text-color-3)' } },
            row.tagName,
          ),
        ]),
    },
    {
      title: t('network.ot.alarms.col.type'),
      subtitle: t('network.ot.alarms.col.typeSub'),
      key: 'alarmType',
      width: 150,
      render: (row) =>
        h('span', { style: { fontFamily: 'monospace', fontSize: '0.75rem' } }, row.alarmType),
    },
    {
      title: t('network.ot.alarms.col.message'),
      subtitle: t('network.ot.alarms.col.messageSub'),
      key: 'message',
      minWidth: 260,
      render: (row) =>
        h('span', { style: { fontSize: '0.8125rem' } }, row.message),
    },
    {
      title: t('network.ot.alarms.col.level'),
      subtitle: t('network.ot.alarms.col.levelSub'),
      key: 'purdueLevel',
      width: 110,
      align: 'center',
      sorter: (a, b) => a.purdueLevel - b.purdueLevel,
      render: (row) =>
        h(
          TfoBadge,
          { variant: purdueVariant(row.purdueLevel) },
          { default: () => t('network.ot.purdue.short', { level: row.purdueLevel }) },
        ),
    },
    {
      title: t('network.ot.alarms.col.state'),
      subtitle: t('network.ot.alarms.col.stateSub'),
      key: 'state',
      width: 130,
      align: 'center',
      render: (row) =>
        h(
          TfoBadge,
          { variant: ALARM_STATE_VARIANT[row.state] ?? 'default' },
          { default: () => t(`network.ot.alarmState.${row.state}`) },
        ),
    },
  ]);
}
