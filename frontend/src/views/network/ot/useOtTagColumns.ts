import { h, computed, type ComputedRef } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import TfoBadge from '@/platform/components/badges/TfoBadge.vue';
import { timeCell } from '@/platform';
import type { OtmTag } from '@/api/ot-monitoring';
import { QUALITY_VARIANT } from './otmFormat';

export type OtmTagColumn = DataTableColumns<OtmTag>[number] & { subtitle?: string };

/** OT Tag Browser datatable columns (datatableId: OTM30003). */
export function useOtTagColumns(
  t: (key: string) => string,
): ComputedRef<OtmTagColumn[]> {
  return computed<OtmTagColumn[]>(() => [
    {
      title: t('network.ot.tags.col.tag'),
      subtitle: t('network.ot.tags.col.tagSub'),
      key: 'tagName',
      minWidth: 220,
      sorter: (a, b) => a.tagName.localeCompare(b.tagName),
      render: (row) =>
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px' } }, [
          h(
            'span',
            { style: { fontWeight: 600, fontSize: '0.8125rem', fontFamily: 'monospace' } },
            row.tagName,
          ),
          h(
            'span',
            { style: { fontSize: '0.6875rem', color: 'var(--n-text-color-3)' } },
            row.address,
          ),
        ]),
    },
    {
      title: t('network.ot.tags.col.dataType'),
      subtitle: t('network.ot.tags.col.dataTypeSub'),
      key: 'dataType',
      width: 120,
      align: 'center',
      render: (row) =>
        h('span', { style: { fontFamily: 'monospace', fontSize: '0.75rem' } }, row.dataType),
    },
    {
      title: t('network.ot.tags.col.value'),
      subtitle: t('network.ot.tags.col.valueSub'),
      key: 'lastValue',
      width: 150,
      align: 'right',
      render: (row) =>
        h(
          'span',
          { style: { fontVariantNumeric: 'tabular-nums', fontWeight: 600, fontSize: '0.8125rem' } },
          row.unit ? `${row.lastValue} ${row.unit}` : row.lastValue,
        ),
    },
    {
      title: t('network.ot.tags.col.quality'),
      subtitle: t('network.ot.tags.col.qualitySub'),
      key: 'lastQuality',
      width: 130,
      align: 'center',
      sorter: (a, b) => a.lastQuality.localeCompare(b.lastQuality),
      render: (row) =>
        h(
          TfoBadge,
          { variant: QUALITY_VARIANT[row.lastQuality] ?? 'default' },
          { default: () => t(`network.ot.quality.${row.lastQuality}`) },
        ),
    },
    {
      title: t('network.ot.tags.col.updated'),
      subtitle: t('network.ot.tags.col.updatedSub'),
      key: 'updatedAt',
      width: 190,
      sorter: (a, b) => a.updatedAt.localeCompare(b.updatedAt),
      render: (row) => timeCell(row.updatedAt),
    },
  ]);
}
