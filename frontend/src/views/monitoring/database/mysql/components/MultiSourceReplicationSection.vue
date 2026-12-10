<script setup lang="ts">
import { ref, computed, watch, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  NCard,
  NSpace,
  NSpin,
  useMessage,
  NTag,
  NSelect,
} from 'naive-ui'
import { TfoIcon, TfoChartPanel, TfoSectionCard, TfoSelect } from '@/platform'
import { useGraphFromRegistry } from '@/composables/useGraphFromRegistry'
import type { EChartsOption } from 'echarts'
import { mariaDBMonitoringApi } from '@/api/db-monitoring-mariadb'
import type { ReplicationChannels } from '@/types/db-monitoring-mariadb'
import ReplicationChannelCard from './ReplicationChannelCard.vue'

interface Props {
  instanceId: string
  timeRange?: { from: Date; to: Date }
  refreshKey?: number
}

const props = defineProps<Props>()
const { t } = useI18n()
const message = useMessage()

const loading = ref(false)
const channels = ref<ReplicationChannels['channels']>([])
const selectedChannel = ref<string | null>(null)

const graph = useGraphFromRegistry('DBM10043', { instanceId: props.instanceId })

const option = computed<EChartsOption>(() => ({
  xAxis: { type: 'time' as const },
  yAxis: { type: 'value' as const },
  series: graph.series.value.map(s => ({
    type: graph.definition.chartType === 'bar' ? ('bar' as const) : ('line' as const),
    name: s.name,
    data: s.data,
    itemStyle: s.color ? { color: s.color } : undefined,
  })),
}))

const healthyChannels = computed(() => channels.value.filter(ch => ch.ioRunning && ch.sqlRunning).length)
const unhealthyChannels = computed(() => channels.value.length - healthyChannels.value)
const hasErrors = computed(() => channels.value.some(ch => ch.lastError))

const channelOptions = computed(() => [
  { label: t('monitoring.database.mysql.multiRepl.allChannels'), value: '' as const },
  ...channels.value.map(ch => ({
    label: ch.name || t('monitoring.database.mysql.multiRepl.default'),
    value: ch.name,
  })),
])

async function fetchChannels() {
  if (!props.instanceId) return
  loading.value = true
  try {
    const response = await mariaDBMonitoringApi.getReplicationChannels(
      props.instanceId,
      props.timeRange
        ? { from: props.timeRange.from.toISOString(), to: props.timeRange.to.toISOString() }
        : undefined,
    )
    channels.value = response.channels
    if (response.channels.length > 0 && !selectedChannel.value) {
      selectedChannel.value = response.channels[0].name
    }
  } catch (error) {
    console.error('Failed to fetch replication channels:', error)
    message.error(t('monitoring.database.mysql.multiRepl.loadError'))
  } finally {
    loading.value = false
  }
}

onMounted(() => { fetchChannels() })
watch(() => props.refreshKey, () => { fetchChannels() })
watch(() => props.timeRange, () => { fetchChannels() })
const collapsed = ref(false)
</script>

<template>
  <TfoSectionCard :title="t('monitoring.database.mysql.multiRepl.title')" icon="carbon:replicate" v-model:collapsed="collapsed">
    <template #header-extra>
      <NSpace>
        <NTag v-if="hasErrors" type="error" size="small">{{ t('monitoring.database.mysql.multiRepl.errorsDetected') }}</NTag>
        <NTag v-else type="success" size="small">{{ t('monitoring.database.mysql.multiRepl.allHealthy') }}</NTag>
        <NTag type="info" size="small">{{ t('monitoring.database.mysql.multiRepl.healthyCount', { healthy: healthyChannels, total: channels.length }) }}</NTag>
      </NSpace>
    </template>

    <div style="margin-bottom: 16px;">
      <TfoChartPanel
        widget-id="DBM10043"
        signal="metrics"
        :title="graph.definition.title"
        :subtitle="graph.definition.description"
        :unit="graph.definition.unit"
        icon="carbon:chart-line"
        :option="option"
        :description="graph.definition.title"
        show-query-bar
        :query-collapsed="true"
        :loading="graph.loading.value"
      />
    </div>

    <NSpin :show="loading" size="small">
      <template v-if="channels.length > 0">
        <div class="mb-4">
          <TfoSelect
            v-model:value="selectedChannel"
            :options="channelOptions"
            :placeholder="t('monitoring.database.mysql.multiRepl.selectChannel')"
            clearable
            size="small"
            style="width: 300px"
          />
        </div>

        <div class="space-y-3">
          <ReplicationChannelCard
            v-for="channel in channels"
            :key="channel.name"
            :channel="channel"
            :selected="selectedChannel === channel.name"
            @select="selectedChannel = channel.name"
          />
        </div>

        <div class="mt-4 grid grid-cols-3 gap-4">
          <div class="p-3 bg-blue-50 [data-tfo-theme='dark']:bg-blue-900/20 rounded">
            <div class="flex items-center gap-2 mb-1">
              <TfoIcon icon="carbon:chart-areaspline" color="var(--color-info)" />
              <div class="text-sm font-semibold text-blue-700 [data-tfo-theme='dark']:text-blue-300">{{ t('monitoring.database.mysql.multiRepl.totalChannels') }}</div>
            </div>
            <div class="text-2xl font-bold text-blue-600 [data-tfo-theme='dark']:text-blue-400">{{ channels.length }}</div>
          </div>

          <div class="p-3 bg-green-50 [data-tfo-theme='dark']:bg-green-900/20 rounded">
            <div class="flex items-center gap-2 mb-1">
              <TfoIcon icon="carbon:checkmark-filled" color="var(--color-success)" />
              <div class="text-sm font-semibold text-green-700 [data-tfo-theme='dark']:text-green-300">{{ t('monitoring.database.mysql.multiRepl.healthy') }}</div>
            </div>
            <div class="text-2xl font-bold text-green-600 [data-tfo-theme='dark']:text-green-400">{{ healthyChannels }}</div>
          </div>

          <div
            class="p-3 rounded"
            :class="unhealthyChannels > 0 ? 'bg-red-50 [data-tfo-theme=\'dark\']:bg-red-900/20' : 'bg-gray-50 [data-tfo-theme=\'dark\']:bg-gray-800'"
          >
            <div class="flex items-center gap-2 mb-1">
              <TfoIcon
                :icon="unhealthyChannels > 0 ? 'carbon:close-outline' : 'carbon:checkmark-filled'"
                :color="unhealthyChannels > 0 ? 'var(--color-error)' : 'var(--color-success)'"
              />
              <div
                class="text-sm font-semibold"
                :class="unhealthyChannels > 0 ? 'text-red-700 [data-tfo-theme=\'dark\']:text-red-300' : 'text-gray-700 [data-tfo-theme=\'dark\']:text-gray-300'"
              >
                {{ unhealthyChannels > 0 ? t('monitoring.database.mysql.multiRepl.issues') : t('monitoring.database.mysql.multiRepl.noIssues') }}
              </div>
            </div>
            <div
              class="text-2xl font-bold"
              :class="unhealthyChannels > 0 ? 'text-red-600 [data-tfo-theme=\'dark\']:text-red-400' : 'text-gray-600 [data-tfo-theme=\'dark\']:text-gray-400'"
            >
              {{ unhealthyChannels }}
            </div>
          </div>
        </div>

        <div v-if="channels.some(ch => ch.lagSeconds > 10)" class="mt-4 p-3 bg-yellow-50 [data-tfo-theme='dark']:bg-yellow-900/20 rounded">
          <div class="flex items-start gap-2">
            <TfoIcon icon="carbon:warning-alt" color="var(--color-warning)" />
            <div>
              <div class="font-semibold text-yellow-700 [data-tfo-theme='dark']:text-yellow-300">{{ t('monitoring.database.mysql.multiRepl.lagDetected') }}</div>
              <div class="text-sm text-yellow-600 [data-tfo-theme='dark']:text-yellow-400 mt-1">
                {{ channels.filter(ch => ch.lagSeconds > 10).map(ch => `${ch.name || t('monitoring.database.mysql.multiRepl.default')}: ${ch.lagSeconds}s`).join(', ') }}
              </div>
            </div>
          </div>
        </div>
      </template>

      <div v-else class="text-center text-gray-400 py-4">
        {{ t('monitoring.database.mysql.multiRepl.noChannels') }}
      </div>
    </NSpin>
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/mysql/components/MultiSourceReplicationSection.scss"></style>
