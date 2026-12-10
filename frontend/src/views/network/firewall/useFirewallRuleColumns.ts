import { h, computed, type ComputedRef } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { NTooltip } from 'naive-ui';
import TfoBadge from '@/platform/components/badges/TfoBadge.vue';
import type { FwmRule } from '@/api/firewall-monitoring';
import { actionVariant } from './fwmFormat';

export type FwmRuleColumn = DataTableColumns<FwmRule>[number] & { subtitle?: string };

/**
 * Rule Analytics datatable columns (datatableId: FWM30002) with flag badges:
 * unused (amber), permissive (red), shadowed (info + shadowedBy tooltip),
 * duplicate.
 */
export function useFirewallRuleColumns(
  t: (key: string) => string,
): ComputedRef<FwmRuleColumn[]> {
  return computed<FwmRuleColumn[]>(() => [
    {
      title: t('network.firewall.ruleCol.seq'),
      subtitle: t('network.firewall.ruleCol.seqSub'),
      key: 'seq',
      width: 80,
      align: 'center',
      sorter: (a, b) => a.seq - b.seq,
      render: (row) =>
        h('span', { style: { fontVariantNumeric: 'tabular-nums' } }, String(row.seq)),
    },
    {
      title: t('network.firewall.ruleCol.name'),
      subtitle: t('network.firewall.ruleCol.nameSub'),
      key: 'ruleName',
      minWidth: 200,
      render: (row) =>
        h('span', { style: { fontWeight: 600, fontSize: '0.8125rem' } }, row.ruleName),
    },
    {
      title: t('network.firewall.ruleCol.source'),
      subtitle: t('network.firewall.ruleCol.sourceSub'),
      key: 'source',
      width: 160,
      render: (row) =>
        h('span', { style: { fontFamily: 'monospace', fontSize: '0.75rem' } }, row.source),
    },
    {
      title: t('network.firewall.ruleCol.destination'),
      subtitle: t('network.firewall.ruleCol.destinationSub'),
      key: 'destination',
      width: 160,
      render: (row) =>
        h('span', { style: { fontFamily: 'monospace', fontSize: '0.75rem' } }, row.destination),
    },
    {
      title: t('network.firewall.ruleCol.service'),
      subtitle: t('network.firewall.ruleCol.serviceSub'),
      key: 'service',
      width: 130,
      render: (row) =>
        h('span', { style: { fontFamily: 'monospace', fontSize: '0.75rem' } }, row.service),
    },
    {
      title: t('network.firewall.ruleCol.action'),
      subtitle: t('network.firewall.ruleCol.actionSub'),
      key: 'action',
      width: 110,
      align: 'center',
      render: (row) =>
        h(
          TfoBadge,
          { variant: actionVariant(row.action) },
          { default: () => t(`network.firewall.ruleAction.${row.action}`) },
        ),
    },
    {
      title: t('network.firewall.ruleCol.hits'),
      subtitle: t('network.firewall.ruleCol.hitsSub'),
      key: 'hitCount',
      width: 120,
      align: 'right',
      sorter: (a, b) => a.hitCount - b.hitCount,
      render: (row) =>
        h(
          'span',
          { style: { fontVariantNumeric: 'tabular-nums', fontSize: '0.8125rem' } },
          row.hitCount.toLocaleString(),
        ),
    },
    {
      title: t('network.firewall.ruleCol.flags'),
      subtitle: t('network.firewall.ruleCol.flagsSub'),
      key: 'flags',
      minWidth: 240,
      render: (row) => {
        const flags = [];
        if (row.unused)
          flags.push(
            h(
              TfoBadge,
              { variant: 'warning' },
              { default: () => t('network.firewall.flag.unused') },
            ),
          );
        if (row.permissive)
          flags.push(
            h(
              TfoBadge,
              { variant: 'error' },
              { default: () => t('network.firewall.flag.permissive') },
            ),
          );
        if (row.shadowed)
          flags.push(
            h(
              NTooltip,
              { trigger: 'hover' },
              {
                trigger: () =>
                  h(
                    TfoBadge,
                    { variant: 'info' },
                    { default: () => t('network.firewall.flag.shadowed') },
                  ),
                default: () =>
                  row.shadowedBy
                    ? t('network.firewall.flag.shadowedBy') + ': ' + row.shadowedBy
                    : t('network.firewall.flag.shadowed'),
              },
            ),
          );
        if (row.duplicate)
          flags.push(
            h(
              TfoBadge,
              { variant: 'default' },
              { default: () => t('network.firewall.flag.duplicate') },
            ),
          );
        if (!flags.length)
          flags.push(
            h(
              TfoBadge,
              { variant: 'success' },
              { default: () => t('network.firewall.flag.clean') },
            ),
          );
        return h('div', { style: { display: 'flex', gap: '4px', flexWrap: 'wrap' } }, flags);
      },
    },
  ]);
}
