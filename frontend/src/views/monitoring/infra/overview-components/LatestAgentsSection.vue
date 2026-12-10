<script setup lang="ts">
import { ref, h, computed } from 'vue';
import { useI18n } from 'vue-i18n';
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue';
import TfoDataTable from '@/platform/components/tables/TfoDataTable.vue';
import { NTag } from 'naive-ui';
import type { DataTableColumns } from 'naive-ui';
import { getOSInfo } from '@/utils/osIcons';
import { getCloudProviderInfo } from '@/utils/cloudProviderIcons';
import { formatBytes } from '@/utils/format';

interface AgentMetrics {
  cpu: { usage: number; cores: number };
  memory: { usedPercent: number; total: number; used: number };
}

interface SystemInfo {
  hostname: string;
  platform: string;
}

interface AgentHostContext {
  type: 'k8s-node' | 'vm';
  provider?: string;
  region?: string;
  clusterId?: string;
  clusterName?: string;
}

interface Agent {
  id: string;
  name: string;
  status: string;
  systemInfo: SystemInfo;
  metrics: AgentMetrics;
  lastSeen: number;
  tags?: string[];
  host?: AgentHostContext;
}

defineProps<{
  agents: Agent[];
  badgeCount: number;
  badgeLabel: string;
  badgeColor: string;
}>();

const emit = defineEmits<{
  (e: 'navigate'): void;
}>();

const { t } = useI18n();
const collapsed = ref(false);

function formatRelativeTime(timestamp: number): string {
  const now = Date.now();
  const diffMs = now - timestamp;
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

// Column type widened with the optional `subtitle` field TfoDataTable reads
// to auto-render the two-line (title + subtitle) header via TfoTableHeaderCell.
type AgentColumn = DataTableColumns<Agent>[number] & { subtitle?: string };

// Table columns
const columns = computed<AgentColumn[]>(() => [
  {
    title: t('monitoring.infra.overview.agents.name'),
    subtitle: t('monitoring.infra.overview.agents.agentIdentity'),
    key: 'name',
    minWidth: 220,
    sorter: (a, b) => a.systemInfo.hostname.localeCompare(b.systemInfo.hostname),
    defaultSortOrder: 'ascend',
    render: (row) =>
      h(
        'div',
        { style: { display: 'flex', alignItems: 'center', gap: '10px' } },
        [
          h(
            'div',
            {
              style: {
                width: '32px',
                height: '32px',
                borderRadius: '6px',
                background: 'rgba(99, 102, 241, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: '0',
              },
            },
            [
              h(TfoIcon, {
                icon: getOSInfo(row.systemInfo.platform).icon,
                size: 16,
                color: getOSInfo(row.systemInfo.platform).color,
              }),
            ]
          ),
          h(
            'div',
            { style: { display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 } },
            [
              h(
                'span',
                {
                  style: {
                    fontWeight: '600',
                    fontSize: '0.8125rem',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  },
                },
                `${row.systemInfo.hostname} (${row.id.slice(0, 8)})`
              ),
              h(
                'span',
                {
                  style: {
                    fontSize: '0.6875rem',
                    color: 'var(--n-text-color-3)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  },
                },
                `id: ${row.id}`
              ),
            ]
          ),
        ]
      ),
  },
  {
    title: t('monitoring.infra.overview.agents.status'),
    subtitle: t('monitoring.infra.overview.agents.healthState'),
    key: 'status',
    width: 120,
    align: 'center',
    sorter: (a, b) => a.status.localeCompare(b.status),
    render: (row) => {
      const statusConfig: Record<string, { bg: string; color: string }> = {
        online: { bg: '#22c55e', color: '#ffffff' },
        warning: { bg: '#f59e0b', color: '#ffffff' },
        offline: { bg: '#ef4444', color: '#ffffff' },
      };
      const config = statusConfig[row.status] || { bg: '#666666', color: '#ffffff' };
      return h(
        'span',
        {
          style: {
            display: 'inline-flex',
            alignItems: 'center',
            padding: '4px 10px',
            borderRadius: '4px',
            fontSize: '0.625rem',
            fontWeight: '600',
            backgroundColor: config.bg,
            color: config.color,
            textTransform: 'uppercase',
          },
        },
        row.status
      );
    },
  },
  {
    title: t('monitoring.infra.overview.agents.cpu'),
    subtitle: t('monitoring.infra.overview.agents.vcpuCount'),
    key: 'cpu',
    width: 120,
    align: 'center',
    sorter: (a, b) => a.metrics.cpu.cores - b.metrics.cpu.cores,
    render: (row) => `${row.metrics.cpu.cores || '-'} cores`,
  },
  {
    title: t('monitoring.infra.overview.agents.cpuUsage'),
    subtitle: t('monitoring.infra.overview.agents.currentUtilization'),
    key: 'cpu.usage',
    width: 120,
    align: 'center',
    sorter: (a, b) => a.metrics.cpu.usage - b.metrics.cpu.usage,
    render: (row) => {
      const usage = row.metrics.cpu.usage;
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          type: usage > 80 ? 'error' : usage > 60 ? 'warning' : 'success',
        },
        { default: () => `${usage.toFixed(1)}%` }
      );
    },
  },
  {
    title: t('monitoring.infra.overview.agents.memory'),
    subtitle: t('monitoring.infra.overview.agents.totalCapacity'),
    key: 'memory',
    width: 130,
    align: 'center',
    sorter: (a, b) => a.metrics.memory.total - b.metrics.memory.total,
    render: (row) => formatBytes(row.metrics.memory.total || 0),
  },
  {
    title: t('monitoring.infra.overview.agents.memoryUsage'),
    subtitle: t('monitoring.infra.overview.agents.currentUtilization'),
    key: 'memory.usage',
    width: 130,
    align: 'center',
    sorter: (a, b) => a.metrics.memory.usedPercent - b.metrics.memory.usedPercent,
    render: (row) => {
      const usage = row.metrics.memory.usedPercent;
      return h(
        NTag,
        {
          size: 'small',
          bordered: false,
          type: usage > 80 ? 'error' : usage > 60 ? 'warning' : 'success',
        },
        { default: () => `${usage.toFixed(1)}%` }
      );
    },
  },
  {
    title: t('monitoring.infra.overview.agents.host'),
    subtitle: t('monitoring.infra.overview.agents.nodeType'),
    key: 'host',
    width: 160,
    align: 'center',
    sorter: (a, b) => (a.host?.type || '').localeCompare(b.host?.type || ''),
    render: (row) => {
      const host = row.host;
      if (!host) return h('span', { style: { color: 'var(--n-text-color-3)' } }, '-');

      const isK8s = host.type === 'k8s-node';
      const providerInfo = getCloudProviderInfo(host.provider || '');

      // For K8s nodes, always show the Kubernetes icon (not the underlying cloud provider).
      // Cloud is secondary context — shown as a tooltip or label elsewhere.
      const displayIcon = isK8s
        ? { icon: 'simple-icons:kubernetes', color: '#326CE5', label: 'Kubernetes' }
        : providerInfo;

      return h(
        'div',
        { style: { display: 'flex', gap: '6px', alignItems: 'center', justifyContent: 'center' } },
        [
          h(
            'div',
            {
              title: isK8s
                ? `${t('monitoring.infra.filter.roleK8sNode')} — ${providerInfo.label}`
                : providerInfo.label,
              style: {
                width: '24px',
                height: '24px',
                borderRadius: '4px',
                background: `${displayIcon.color}15`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'default',
              },
            },
            [
              h(TfoIcon, {
                icon: displayIcon.icon,
                size: 12,
                color: displayIcon.color,
              }),
            ]
          ),
          h(
            NTag,
            {
              size: 'tiny',
              bordered: false,
              style: {
                background: isK8s ? '#326ce515' : '#6366f115',
                color: isK8s ? '#326ce5' : '#6366f1',
              },
            },
            { default: () => isK8s ? t('monitoring.infra.filter.roleK8sNode') : t('monitoring.infra.filter.roleVm') }
          ),
        ]
      );
    },
  },
  {
    title: t('monitoring.infra.overview.agents.os'),
    subtitle: t('monitoring.infra.overview.agents.platformFamily'),
    key: 'os',
    width: 150,
    align: 'center',
    sorter: (a, b) => a.systemInfo.platform.localeCompare(b.systemInfo.platform),
    render: (row) => {
      const osInfo = getOSInfo(row.systemInfo.platform);
      return h(
        'div',
        { style: { display: 'flex', gap: '6px', alignItems: 'center', justifyContent: 'center' } },
        [
          h(TfoIcon, {
            icon: osInfo.icon,
            size: 16,
            color: osInfo.color,
          }),
          h('span', { style: { fontSize: '0.75rem', fontWeight: '500' } }, osInfo.label),
        ]
      );
    },
  },
  {
    title: t('monitoring.infra.overview.agents.lastSeen'),
    subtitle: t('monitoring.infra.overview.agents.lastHeartbeat'),
    key: 'lastSeen',
    width: 150,
    align: 'center',
    sorter: (a, b) => a.lastSeen - b.lastSeen,
    render: (row) =>
      h(
        'span',
        { style: { fontSize: '0.75rem', color: 'var(--n-text-color-3)' } },
        formatRelativeTime(row.lastSeen)
      ),
  },
]);
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.infra.overview.latestAgents')"
    icon="carbon:time"
    v-model:collapsed="collapsed"
  >
    <template #title-extra>
      <span class="title-badge"><strong>{{ badgeCount }}</strong>&nbsp;{{ badgeLabel }}</span>
    </template>
    <template #actions>
      <n-button
        text
        size="small"
        class="navigate-btn"
        @click.stop="emit('navigate')"
      >
        <template #icon>
          <TfoIcon icon="carbon:arrow-right" />
        </template>
      </n-button>
    </template>

    <!-- datatableId: INF30005 -->
    <TfoDataTable
      :columns="columns"
      :data="agents"
      :loading="false"
      :scroll-x="1300"
    />
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/infra/overview-components/LatestAgentsSection.scss"></style>
