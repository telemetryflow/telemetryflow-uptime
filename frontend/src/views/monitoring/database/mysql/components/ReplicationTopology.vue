<script setup lang="ts">
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { NTag, NGrid, NGi, NStatistic } from 'naive-ui'
import { TfoIcon } from '@/platform'
import type { ReplicationStatus } from '@/types/db-monitoring-mysql'

const { t } = useI18n()

const props = defineProps<{
  status: ReplicationStatus | null
  instanceHost: string
  instancePort: number
}>()

const isReplicating = computed(() => {
  if (!props.status?.metrics?.length) return false
  const ioRunning = props.status.metrics.find(
    (m: any) => m.metricName === 'db.mysql.replication.io_running',
  )
  const sqlRunning = props.status.metrics.find(
    (m: any) => m.metricName === 'db.mysql.replication.sql_running',
  )
  return ioRunning?.value === 1 && sqlRunning?.value === 1
})

const lagSeconds = computed(() => {
  if (!props.status?.metrics?.length) return null
  const lag = props.status.metrics.find(
    (m: any) => m.metricName === 'db.mysql.replication.lag_seconds',
  )
  return lag?.value ?? null
})

const relayLogSpace = computed(() => {
  if (!props.status?.metrics?.length) return null
  const space = props.status.metrics.find(
    (m: any) => m.metricName === 'db.mysql.replication.relay_log_space',
  )
  return space?.value ?? null
})

function formatBytes(bytes: number | null): string {
  if (bytes === null) return '-'
  if (bytes < 1024) return `${bytes}B`
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)}KB`
  return `${(bytes / 1048576).toFixed(1)}MB`
}
</script>

<template>
  <div class="replication-topology">
    <div class="topology-diagram">
      <div class="topology-node source-node">
        <div class="node-header">
          <TfoIcon icon="carbon:data-base" />
          <span>{{ t('monitoring.database.mysql.replTopology.source') }}</span>
        </div>
        <div class="node-body">
          {{ instanceHost }}:{{ instancePort }}
        </div>
        <n-tag type="success">{{ t('monitoring.database.mysql.replTopology.primary') }}</n-tag>
      </div>

      <div class="topology-arrow">
        <TfoIcon icon="carbon:arrow-right" :size="28" />
        <div class="arrow-label">{{ t('monitoring.database.mysql.replTopology.replication') }}</div>
        <n-tag :type="isReplicating ? 'success' : 'error'">
          {{ isReplicating ? t('monitoring.database.mysql.replTopology.active') : t('monitoring.database.shared.stopped') }}
        </n-tag>
      </div>

      <div class="topology-node replica-node">
        <div class="node-header">
          <TfoIcon icon="carbon:data-base" />
          <span>{{ t('monitoring.database.mysql.replTopology.replica') }}</span>
        </div>
        <div class="node-body">
          {{ instanceHost }}:{{ instancePort + 1 }}
        </div>
        <n-tag :type="isReplicating ? 'success' : 'warning'">
          {{ isReplicating ? t('monitoring.database.mysql.replTopology.synced') : t('monitoring.database.mysql.replTopology.stale') }}
        </n-tag>
      </div>
    </div>

    <n-grid :cols="3" :x-gap="16" style="margin-top: 16px">
      <n-gi>
        <TfoCard>
          <n-statistic
            :label="t('monitoring.database.mysql.channelCard.replicationLag')"
            :value="lagSeconds !== null ? `${lagSeconds}s` : '-'"
          />
        </TfoCard>
      </n-gi>
      <n-gi>
        <TfoCard>
          <n-statistic :label="t('monitoring.database.mysql.channelCard.ioThread')" :value="isReplicating ? t('monitoring.database.shared.running') : t('monitoring.database.shared.stopped')" />
        </TfoCard>
      </n-gi>
      <n-gi>
        <TfoCard>
          <n-statistic :label="t('monitoring.database.mysql.replTopology.relayLogSpace')" :value="formatBytes(relayLogSpace)" />
        </TfoCard>
      </n-gi>
    </n-grid>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mysql/components/ReplicationTopology.scss"></style>
