import { h, computed, type ComputedRef } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import TfoBadge from '@/platform/components/badges/TfoBadge.vue';
import { timeCell } from '@/platform';
import type { FwmThreat } from '@/api/firewall-monitoring';
import { SEVERITY_VARIANT, actionVariant } from './fwmFormat';

export type FwmThreatColumn = DataTableColumns<FwmThreat>[number] & { subtitle?: string };

/**
 * Threat Feed datatable columns (datatableId: FWM30001). Shared by the ops
 * overview recent-threats table and the full Threat Feed page.
 */
export function useFirewallThreatColumns(
  t: (key: string) => string,
): ComputedRef<FwmThreatColumn[]> {
  return computed<FwmThreatColumn[]>(() => [
    {
      title: t('network.firewall.feed.col.time'),
      subtitle: t('network.firewall.feed.col.timeSub'),
      key: 'timestamp',
      width: 190,
      sorter: (a, b) => a.timestamp.localeCompare(b.timestamp),
      render: (row) => timeCell(row.timestamp),
    },
    {
      title: t('network.firewall.feed.col.severity'),
      subtitle: t('network.firewall.feed.col.severitySub'),
      key: 'severity',
      width: 120,
      align: 'center',
      sorter: (a, b) => a.severity.localeCompare(b.severity),
      render: (row) =>
        h(
          TfoBadge,
          { variant: SEVERITY_VARIANT[row.severity] ?? 'default' },
          { default: () => t(`network.firewall.severity.${row.severity}`) },
        ),
    },
    {
      title: t('network.firewall.feed.col.threatType'),
      subtitle: t('network.firewall.feed.col.threatTypeSub'),
      key: 'threatType',
      minWidth: 200,
      render: (row) =>
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px' } }, [
          h('span', { style: { fontWeight: 600, fontSize: '0.8125rem' } }, row.threatName),
          h(
            'span',
            { style: { fontSize: '0.6875rem', color: 'var(--n-text-color-3)' } },
            row.threatType,
          ),
        ]),
    },
    {
      title: t('network.firewall.feed.col.flow'),
      subtitle: t('network.firewall.feed.col.flowSub'),
      key: 'flow',
      minWidth: 240,
      render: (row) =>
        h(
          'span',
          { style: { fontFamily: 'monospace', fontSize: '0.75rem' } },
          `${row.srcIp}:${row.srcPort} → ${row.dstIp}:${row.dstPort}`,
        ),
    },
    {
      title: t('network.firewall.feed.col.protocol'),
      subtitle: t('network.firewall.feed.col.protocolSub'),
      key: 'protocol',
      width: 130,
      render: (row) =>
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px' } }, [
          h('span', { style: { fontSize: '0.8125rem' } }, row.protocol.toUpperCase()),
          h(
            'span',
            { style: { fontSize: '0.6875rem', color: 'var(--n-text-color-3)' } },
            row.application,
          ),
        ]),
    },
    {
      title: t('network.firewall.feed.col.action'),
      subtitle: t('network.firewall.feed.col.actionSub'),
      key: 'action',
      width: 110,
      align: 'center',
      render: (row) =>
        h(
          TfoBadge,
          { variant: actionVariant(row.action) },
          { default: () => t(`network.firewall.action.${row.action}`) },
        ),
    },
    {
      title: t('network.firewall.feed.col.mitre'),
      subtitle: t('network.firewall.feed.col.mitreSub'),
      key: 'mitreTechnique',
      width: 120,
      align: 'center',
      render: (row) =>
        h(TfoBadge, { variant: 'info' }, { default: () => row.mitreTechnique }),
    },
    {
      title: t('network.firewall.feed.col.repeat'),
      subtitle: t('network.firewall.feed.col.repeatSub'),
      key: 'repeatCount',
      width: 100,
      align: 'center',
      sorter: (a, b) => a.repeatCount - b.repeatCount,
      render: (row) =>
        h('span', { style: { fontVariantNumeric: 'tabular-nums' } }, `×${row.repeatCount}`),
    },
  ]);
}
