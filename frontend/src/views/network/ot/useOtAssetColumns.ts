import { h, computed, type ComputedRef } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { timeCell } from '@/platform';
import type { OtmAsset } from '@/api/ot-monitoring';
import { PROTOCOL_COLOR } from './otmFormat';

export type OtmAssetColumn = DataTableColumns<OtmAsset>[number] & { subtitle?: string };

/** OT discovered-assets datatable columns (datatableId: OTM30002). */
export function useOtAssetColumns(
  t: (key: string) => string,
): ComputedRef<OtmAssetColumn[]> {
  return computed<OtmAssetColumn[]>(() => [
    {
      title: t('network.ot.assets.col.ip'),
      subtitle: t('network.ot.assets.col.ipSub'),
      key: 'ipAddress',
      width: 160,
      sorter: (a, b) => a.ipAddress.localeCompare(b.ipAddress),
      render: (row) =>
        h('span', { style: { fontFamily: 'monospace', fontWeight: 600, fontSize: '0.8125rem' } }, row.ipAddress),
    },
    {
      title: t('network.ot.assets.col.vendor'),
      subtitle: t('network.ot.assets.col.vendorSub'),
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
      title: t('network.ot.assets.col.firmware'),
      subtitle: t('network.ot.assets.col.firmwareSub'),
      key: 'firmware',
      width: 140,
      render: (row) =>
        h('span', { style: { fontFamily: 'monospace', fontSize: '0.75rem' } }, row.firmware),
    },
    {
      title: t('network.ot.assets.col.protocol'),
      subtitle: t('network.ot.assets.col.protocolSub'),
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
      title: t('network.ot.assets.col.discoveredVia'),
      subtitle: t('network.ot.assets.col.discoveredViaSub'),
      key: 'discoveredVia',
      width: 160,
      render: (row) =>
        h('span', { style: { fontSize: '0.8125rem' } }, row.discoveredVia),
    },
    {
      title: t('network.ot.assets.col.lastSeen'),
      subtitle: t('network.ot.assets.col.lastSeenSub'),
      key: 'lastSeenAt',
      width: 190,
      sorter: (a, b) => a.lastSeenAt.localeCompare(b.lastSeenAt),
      render: (row) => timeCell(row.lastSeenAt),
    },
  ]);
}
