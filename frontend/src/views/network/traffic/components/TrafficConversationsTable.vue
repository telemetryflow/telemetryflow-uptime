<script setup lang="ts">
import { computed, h, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { NTag } from 'naive-ui'
import { TfoSectionCard, TfoDataTable, TfoEmptyState, TfoSpinner, timeCell } from '@/platform'
import { fmtBytes, fmtNum } from '@/views/network/shared/format'
import type { FlowConversation } from '@/api/network-monitoring'

interface Props {
  conversations: FlowConversation[]
  loading?: boolean
}
defineProps<Props>()

const { t } = useI18n()
const collapsed = ref(false)

const columns = computed(() => [
  {
    title: t('network.traffic.conversations.cols.conversation'), subtitle: t('network.traffic.conversations.cols.conversationSub'), key: 'flow', width: 320,
    render: (r: FlowConversation) =>
      h('span', { style: { fontFamily: 'monospace', fontSize: '12px' } }, `${r.srcIp}:${r.srcPort} → ${r.dstIp}:${r.dstPort}`),
  },
  {
    title: t('network.traffic.conversations.cols.protocol'), subtitle: t('network.traffic.conversations.cols.protocolSub'), key: 'protocol', width: 90,
    render: (r: FlowConversation) => h(NTag, { size: 'small' }, () => r.protocol),
  },
  { title: t('network.traffic.conversations.cols.application'), subtitle: t('network.traffic.conversations.cols.applicationSub'), key: 'application', width: 120 },
  {
    title: t('network.traffic.conversations.cols.bytes'), subtitle: t('network.traffic.conversations.cols.bytesSub'), key: 'bytes', width: 100,
    sorter: (a: FlowConversation, b: FlowConversation) => a.bytes - b.bytes,
    render: (r: FlowConversation) => fmtBytes(r.bytes),
  },
  {
    title: t('network.traffic.conversations.cols.packets'), subtitle: t('network.traffic.conversations.cols.packetsSub'), key: 'packets', width: 90,
    sorter: (a: FlowConversation, b: FlowConversation) => a.packets - b.packets,
    render: (r: FlowConversation) => fmtNum(r.packets),
  },
  {
    title: t('network.traffic.conversations.cols.duration'), subtitle: t('network.traffic.conversations.cols.durationSub'), key: 'duration', width: 100,
    render: (r: FlowConversation) => `${r.duration}s`,
  },
  { title: t('network.traffic.conversations.cols.lastSeen'), subtitle: t('network.traffic.conversations.cols.lastSeenSub'), key: 'lastSeen', width: 160, render: (r: FlowConversation) => timeCell(r.lastSeen) },
])
</script>

<template>
  <TfoSectionCard :title="t('network.traffic.conversations.title', { n: conversations.length })" icon="carbon:arrows-horizontal" accent="info" v-model:collapsed="collapsed">
    <TfoSpinner v-if="loading" :label="t('network.traffic.conversations.loading')" />
    <TfoEmptyState
      v-else-if="conversations.length === 0"
      icon="carbon:arrows-horizontal"
      :title="t('network.traffic.conversations.empty.title')"
      :body="t('network.traffic.conversations.empty.body')"
    />
    <TfoDataTable
      v-else
      :columns="columns"
      :data="conversations"
      :row-key="(r: FlowConversation) => `${r.srcIp}:${r.srcPort}-${r.dstIp}:${r.dstPort}`"
      :scroll-x="1000"
      size="small"
      show-count
      :count-label="t('network.traffic.conversations.countLabel')"
      exportable
      export-filename="network-conversations"
      searchable
      :search-placeholder="t('network.traffic.conversations.searchPlaceholder')"
    />
  </TfoSectionCard>
</template>
