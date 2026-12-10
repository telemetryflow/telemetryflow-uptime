import { h, computed, type ComputedRef } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import TfoBadge from '@/platform/components/badges/TfoBadge.vue';
import { timeCell } from '@/platform';
import type { OtmDevice } from '@/api/ot-monitoring';
import { STATUS_VARIANT, purdueVariant, PROTOCOL_COLOR } from './otmFormat';

export type OtmDeviceColumn = DataTableColumns<OtmDevice>[number] & { subtitle?: string };

/** OT Devices datatable columns (datatableId: OTM30001). */
export function useOtDeviceColumns(
  t: (key: string, named?: Record<string, unknown>) => string,
): ComputedRef<OtmDeviceColumn[]> {
  return computed<OtmDeviceColumn[]>(() => [
    {
      title: t('network.ot.devices.col.name'),
      subtitle: t('network.ot.devices.col.nameSub'),
      key: 'name',
      minWidth: 180,
      sorter: (a, b) => a.name.localeCompare(b.name),
      render: (row) =>
        h('span', { style: { fontWeight: 600, fontSize: '0.8125rem' } }, row.name),
    },
    {
      title: t('network.ot.devices.col.protocol'),
      subtitle: t('network.ot.devices.col.protocolSub'),
      key: 'protocol',
      width: 140,
      align: 'center',
      render: (row) =>
        h(
          'span',
          {
            style: {
              fontWeight: 600,
              fontSize: '0.75rem',
              color: PROTOCOL_COLOR[row.protocol] ?? 'var(--n-text-color)',
            },
          },
          row.protocol,
        ),
    },
    {
      title: t('network.ot.devices.col.vendor'),
      subtitle: t('network.ot.devices.col.vendorSub'),
      key: 'vendor',
      minWidth: 160,
      render: (row) =>
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px' } }, [
          h('span', { style: { fontSize: '0.8125rem' } }, row.vendor),
          h(
            'span',
            { style: { fontSize: '0.6875rem', color: 'var(--n-text-color-3)' } },
            row.model,
          ),
        ]),
    },
    {
      title: t('network.ot.devices.col.ip'),
      subtitle: t('network.ot.devices.col.ipSub'),
      key: 'ipAddress',
      width: 150,
      render: (row) =>
        h('span', { style: { fontFamily: 'monospace', fontSize: '0.75rem' } }, row.ipAddress),
    },
    {
      title: t('network.ot.devices.col.level'),
      subtitle: t('network.ot.devices.col.levelSub'),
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
      title: t('network.ot.devices.col.status'),
      subtitle: t('network.ot.devices.col.statusSub'),
      key: 'status',
      width: 120,
      align: 'center',
      render: (row) =>
        h(
          TfoBadge,
          { variant: STATUS_VARIANT[row.status] ?? 'default' },
          { default: () => t(`network.ot.status.${row.status}`) },
        ),
    },
    {
      title: t('network.ot.devices.col.lastSeen'),
      subtitle: t('network.ot.devices.col.lastSeenSub'),
      key: 'lastSeenAt',
      width: 190,
      sorter: (a, b) => a.lastSeenAt.localeCompare(b.lastSeenAt),
      render: (row) => timeCell(row.lastSeenAt),
    },
  ]);
}
