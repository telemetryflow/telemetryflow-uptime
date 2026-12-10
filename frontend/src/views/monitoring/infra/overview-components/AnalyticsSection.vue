<script setup lang="ts">
import { ref, computed, h } from 'vue';
import { useI18n } from 'vue-i18n';
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import { NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { formatBytes } from '@/utils/format';

interface VirtualMachine {
  id: string;
  name: string;
  hostname?: string;
  provider: string;
  region: string;
  cpu: { usage: number };
  memory: { usedPercent: number };
  disk: { usedPercent: number };
  network: { bytesIn: number; bytesOut: number };
  k8s?: { isK8sNode?: boolean };
}

const props = defineProps<{
  topCPUConsumers: VirtualMachine[];
  topMemoryConsumers: VirtualMachine[];
  topDiskConsumers: VirtualMachine[];
  topNetworkConsumers: VirtualMachine[];
  badgeCount: number;
  badgeLabel: string;
  badgeColor: string;
}>();

const { t } = useI18n();
const collapsed = ref(false);

// Combine all top lists into a unique set (deduped by id)
const allConsumers = computed<VirtualMachine[]>(() => {
  const seen = new Map<string, VirtualMachine>();
  for (const vm of [
    ...props.topCPUConsumers,
    ...props.topMemoryConsumers,
    ...props.topDiskConsumers,
    ...props.topNetworkConsumers,
  ]) {
    if (!seen.has(vm.id)) seen.set(vm.id, vm);
  }
  return Array.from(seen.values());
});

function tagType(percent: number): 'error' | 'warning' | 'success' {
  if (percent >= 90) return 'error';
  if (percent >= 75) return 'warning';
  return 'success';
}

// Column type widened with the optional `subtitle` field TfoDataTable reads
// to auto-render the two-line (title + subtitle) header via TfoTableHeaderCell.
type VMColumn = DataTableColumns<VirtualMachine>[number] & {
  subtitle?: string;
};

const columns = computed<VMColumn[]>(() => [
  {
    title: t('monitoring.infra.overview.consumers.hostNode'),
    subtitle: t('monitoring.infra.overview.consumers.instanceIdentity'),
    key: 'name',
    minWidth: 260,
    ellipsis: { tooltip: true },
    sorter: (a, b) => a.name.localeCompare(b.name),
    render: (row) =>
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '2px' } }, [
        h('span', { style: { fontWeight: 600, fontSize: '0.8125rem', color: 'var(--n-text-color)' } }, `${row.name} (${row.id.slice(0, 8)})`),
        h('span', { style: { fontSize: '0.6875rem', color: 'var(--n-text-color-3)', fontFamily: 'monospace' } }, `id: ${row.id}`),
      ]),
  },
  {
    title: t('monitoring.infra.overview.consumers.type'),
    subtitle: t('monitoring.infra.overview.consumers.nodeType'),
    key: 'type',
    width: 120,
    align: 'center',
    render: (row) =>
      h(
        NTag,
        {
          size: 'small',
          bordered: false,
          style: {
            background: row.k8s?.isK8sNode ? '#326ce515' : '#6366f115',
            color: row.k8s?.isK8sNode ? '#326ce5' : '#6366f1',
          },
        },
        { default: () => (row.k8s?.isK8sNode ? 'K8s' : 'VM') },
      ),
  },
  {
    title: t('monitoring.infra.overview.consumers.cpuPct'),
    subtitle: t('monitoring.infra.overview.consumers.currentUtilization'),
    key: 'cpu',
    width: 150,
    align: 'center',
    defaultSortOrder: 'descend',
    sorter: (a, b) => a.cpu.usage - b.cpu.usage,
    render: (row) =>
      h(NTag, { size: 'small', bordered: false, type: tagType(row.cpu.usage) }, { default: () => `${row.cpu.usage.toFixed(1)}%` }),
  },
  {
    title: t('monitoring.infra.overview.consumers.memoryPct'),
    subtitle: t('monitoring.infra.overview.consumers.currentUtilization'),
    key: 'memory',
    width: 150,
    align: 'center',
    sorter: (a, b) => a.memory.usedPercent - b.memory.usedPercent,
    render: (row) =>
      h(NTag, { size: 'small', bordered: false, type: tagType(row.memory.usedPercent) }, { default: () => `${row.memory.usedPercent.toFixed(1)}%` }),
  },
  {
    title: t('monitoring.infra.overview.consumers.diskPct'),
    subtitle: t('monitoring.infra.overview.consumers.currentUtilization'),
    key: 'disk',
    width: 150,
    align: 'center',
    sorter: (a, b) => a.disk.usedPercent - b.disk.usedPercent,
    render: (row) =>
      h(NTag, { size: 'small', bordered: false, type: tagType(row.disk.usedPercent) }, { default: () => `${row.disk.usedPercent.toFixed(1)}%` }),
  },
  {
    title: t('monitoring.infra.overview.consumers.networkInOut'),
    subtitle: t('monitoring.infra.overview.consumers.recvSent'),
    key: 'network',
    width: 185,
    align: 'right',
    sorter: (a, b) => (a.network.bytesIn + a.network.bytesOut) - (b.network.bytesIn + b.network.bytesOut),
    render: (row) =>
      h('div', {
        style: {
          display: 'flex',
          flexDirection: 'column',
          gap: '1px',
          fontSize: '0.75rem',
          textAlign: 'right',
          fontVariantNumeric: 'tabular-nums',
        },
      }, [
        h('span', { style: { color: '#22c55e' } }, `${formatBytes(row.network.bytesIn)} recv`),
        h('span', { style: { color: '#3b82f6' } }, `${formatBytes(row.network.bytesOut)} sent`),
      ]),
  },
]);
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.infra.overview.topConsumers')"
    icon="carbon:chart-line-data"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span
        class="section-badge"
        :class="`badge-${badgeColor}`"
      >
        <span class="badge-number">{{ badgeCount }}</span> {{ badgeLabel }}
      </span>
    </template>

    <!-- datatableId: INF30006 -->
    <TfoDataTable
      :columns="columns"
      :data="allConsumers"
      :loading="false"
      :scroll-x="1015"
    />
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/infra/overview-components/AnalyticsSection.scss"></style>
