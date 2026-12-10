<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { NTag } from 'naive-ui'
import { TfoIcon, TfoKeyValueColor, type ColorKeyValueRow } from '@/platform'

const { t } = useI18n()

interface Props {
  bytesSent?: number
  bytesReceived?: number
  tmpTables?: number
  tmpDiskTables?: number
  filesort?: boolean
  fullScan?: boolean
  fullJoin?: boolean
  qcHit?: boolean
}

const props = defineProps<Props>()

function formatBytes(bytes: number): string {
  if (bytes >= 1048576) return `${(bytes / 1048576).toFixed(1)} MB`
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${bytes} B`
}

const ioRows = computed<ColorKeyValueRow[]>(() => {
  const rows: ColorKeyValueRow[] = []
  if (props.bytesSent !== undefined)
    rows.push({ key: t('monitoring.database.mysql.slowQueryDetail.bytesSent'), value: formatBytes(props.bytesSent), icon: 'carbon:arrow-up', iconColor: '#0ea5e9', mono: true })
  if (props.bytesReceived !== undefined)
    rows.push({ key: t('monitoring.database.mysql.slowQueryDetail.bytesReceived'), value: formatBytes(props.bytesReceived), icon: 'carbon:arrow-down', iconColor: '#14b8a6', mono: true })
  return rows
})
</script>

<template>
  <TfoKeyValueColor
    v-if="ioRows.length > 0"
    :title="t('monitoring.database.mysql.slowQueryDetail.title')"
    icon="carbon:logo-percona"
    :rows="ioRows"
  />

  <div class="mt-3 flex flex-wrap gap-2">
    <NTag v-if="props.tmpTables" type="info" size="small">
      <template #icon><TfoIcon icon="carbon:table" /></template>
      {{ t('monitoring.database.mysql.slowQueryDetail.tempTables', { n: props.tmpTables }) }}
    </NTag>
    <NTag v-if="props.tmpDiskTables && props.tmpDiskTables > 0" type="error" size="small">
      <template #icon><TfoIcon icon="carbon:warning-filled" /></template>
      {{ t('monitoring.database.mysql.slowQueryDetail.tempDiskTables', { n: props.tmpDiskTables }) }}
    </NTag>
    <NTag v-if="props.filesort" type="warning" size="small">
      <template #icon><TfoIcon icon="carbon:sort" /></template>
      {{ t('monitoring.database.mysql.slowQueryDetail.filesortUsed') }}
    </NTag>
    <NTag v-if="props.fullScan" type="error" size="small">
      <template #icon><TfoIcon icon="carbon:scan" /></template>
      {{ t('monitoring.database.mysql.slowQueryDetail.fullTableScan') }}
    </NTag>
    <NTag v-if="props.fullJoin" type="warning" size="small">
      <template #icon><TfoIcon icon="carbon:join-inner" /></template>
      {{ t('monitoring.database.mysql.slowQueryDetail.fullJoin') }}
    </NTag>
    <NTag v-if="props.qcHit" type="success" size="small">
      <template #icon><TfoIcon icon="carbon:renew" /></template>
      {{ t('monitoring.database.mysql.slowQueryDetail.queryCacheHit') }}
    </NTag>
  </div>
</template>
