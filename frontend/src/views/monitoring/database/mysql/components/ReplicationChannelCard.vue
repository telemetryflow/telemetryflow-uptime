<script setup lang="ts">
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NTag,
  NDescriptions,
  NDescriptionsItem,
  NButton,
  NSpace,
  NGrid,
} from 'naive-ui'
import { TfoIcon } from '@/platform'
import type { ReplicationChannel } from '@/types/db-monitoring-mariadb'

interface Props {
  channel: ReplicationChannel
  selected?: boolean
}

const emit = defineEmits<{
  select: [channel: string]
}>()

const props = defineProps<Props>()

const { t } = useI18n()

const ioStatusColor = computed(() => props.channel.ioRunning ? 'success' : 'error')
const sqlStatusColor = computed(() => props.channel.sqlRunning ? 'success' : 'error')

const lagColor = computed(() => {
  if (props.channel.lagSeconds === 0) return 'success'
  if (props.channel.lagSeconds < 5) return 'warning'
  return 'error'
})

const formatGtidPos = (gtid: string) => {
  if (!gtid) return '-'
  if (gtid.length > 40) return `${gtid.substring(0, 37)}...`
  return gtid
}

const copyToClipboard = (text: string) => {
  navigator.clipboard.writeText(text)
}
</script>

<template>
  <TfoCard
    :class="selected ? 'ring-2 ring-blue-500' : ''"
    class="cursor-pointer transition-all hover:shadow-md"
    @click="emit('select', channel.name)"
  >
    <template #title>
      <NSpace align="center">
        <TfoIcon icon="carbon:network-2" color="var(--color-info)" />
        <span class="font-semibold">{{ channel.name || t('monitoring.database.mysql.channelCard.defaultChannel') }}</span>
        <NTag v-if="channel.connectionName" type="info">{{ channel.connectionName }}</NTag>
      </NSpace>
    </template>

    <div class="space-y-4">
      <NGrid :cols="2" :x-gap="12" :y-gap="8">
        <div class="flex items-center justify-between">
          <span class="text-sm text-gray-500">{{ t('monitoring.database.mysql.channelCard.ioThread') }}</span>
          <NTag :type="ioStatusColor">{{ channel.ioRunning ? t('monitoring.database.shared.running') : t('monitoring.database.shared.stopped') }}</NTag>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-sm text-gray-500">{{ t('monitoring.database.mysql.channelCard.sqlThread') }}</span>
          <NTag :type="sqlStatusColor">{{ channel.sqlRunning ? t('monitoring.database.shared.running') : t('monitoring.database.shared.stopped') }}</NTag>
        </div>
      </NGrid>

      <NDescriptions label-placement="left" :column="1">
        <NDescriptionsItem :label="t('monitoring.database.mysql.channelCard.replicationLag')">
          <div class="flex items-center gap-2">
            <TfoIcon
              :icon="lagColor === 'success' ? 'carbon:checkmark-filled' : 'carbon:warning'"
              :color="lagColor === 'error' ? 'var(--color-error)' : lagColor === 'warning' ? 'var(--color-warning)' : 'var(--color-success)'"
            />
            <span class="font-semibold" :class="lagColor === 'error' ? 'text-red-500' : ''">{{ channel.lagSeconds }}s</span>
          </div>
        </NDescriptionsItem>

        <NDescriptionsItem :label="t('monitoring.database.mysql.channelCard.gtidPosition')">
          <div class="flex items-center gap-2">
            <code class="text-xs bg-gray-100 [data-tfo-theme='dark']:bg-gray-800 px-2 py-1 rounded font-mono">
              {{ formatGtidPos(channel.gtidPos) }}
            </code>
            <NButton size="tiny" quaternary @click="copyToClipboard(channel.gtidPos)">
              <template #icon><TfoIcon icon="carbon:copy" /></template>
            </NButton>
          </div>
        </NDescriptionsItem>

        <NDescriptionsItem :label="t('monitoring.database.mysql.channelCard.master')">
          <div class="flex items-center gap-2">
            <TfoIcon icon="carbon:server-proxy" color="var(--text-quaternary)" />
            <span>{{ channel.masterHost }}:{{ channel.masterPort }}</span>
            <span class="text-xs text-gray-400">{{ t('monitoring.database.mysql.channelCard.idLabel', { id: channel.masterServerId }) }}</span>
          </div>
        </NDescriptionsItem>

        <NDescriptionsItem :label="t('monitoring.database.mysql.channelCard.threadStates')">
          <div class="space-y-1">
            <div class="flex items-center gap-2 text-xs">
              <span class="text-gray-500 w-24">{{ t('monitoring.database.mysql.channelCard.ioState') }}</span>
              <span class="font-mono text-xs">{{ channel.ioState }}</span>
            </div>
            <div class="flex items-center gap-2 text-xs">
              <span class="text-gray-500 w-24">{{ t('monitoring.database.mysql.channelCard.sqlState') }}</span>
              <span class="font-mono text-xs">{{ channel.sqlState }}</span>
            </div>
          </div>
        </NDescriptionsItem>

        <NDescriptionsItem v-if="channel.lastError" :label="t('monitoring.database.mysql.channelCard.lastError')">
          <div class="p-2 bg-red-50 [data-tfo-theme='dark']:bg-red-900/20 rounded">
            <div class="flex items-start gap-2">
              <TfoIcon icon="carbon:warning-alt" color="var(--color-error)" />
              <div class="text-sm text-red-700 [data-tfo-theme='dark']:text-red-300">{{ channel.lastError }}</div>
            </div>
          </div>
        </NDescriptionsItem>

        <NDescriptionsItem v-if="channel.retriedTransactions > 0" :label="t('monitoring.database.mysql.channelCard.retriedTransactions')">
          <div class="flex items-center gap-2">
            <TfoIcon icon="carbon:restart" color="var(--color-warning)" />
            <span class="font-semibold text-orange-600 [data-tfo-theme='dark']:text-orange-400">{{ channel.retriedTransactions }}</span>
            <span class="text-xs text-gray-400">{{ t('monitoring.database.mysql.channelCard.transactionsRetried') }}</span>
          </div>
        </NDescriptionsItem>
      </NDescriptions>

      <div
        v-if="!channel.ioRunning || !channel.sqlRunning || channel.lastError"
        class="p-3 bg-orange-50 [data-tfo-theme='dark']:bg-orange-900/20 rounded"
      >
        <div class="flex items-start gap-2">
          <TfoIcon icon="carbon:information-filled" color="var(--color-warning)" />
          <div class="text-sm text-orange-700 [data-tfo-theme='dark']:text-orange-300">
            {{
              !channel.ioRunning && !channel.sqlRunning
                ? t('monitoring.database.mysql.channelCard.bothStopped')
                : !channel.ioRunning
                  ? t('monitoring.database.mysql.channelCard.ioStopped')
                  : !channel.sqlRunning
                    ? t('monitoring.database.mysql.channelCard.sqlStopped')
                    : t('monitoring.database.mysql.channelCard.channelIssues')
            }}
          </div>
        </div>
      </div>
    </div>
  </TfoCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mysql/components/ReplicationChannelCard.scss"></style>
