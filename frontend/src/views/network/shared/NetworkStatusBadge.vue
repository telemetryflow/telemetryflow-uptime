<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { NTag } from 'naive-ui'

const { t } = useI18n()

const props = withDefaults(defineProps<{
  status: string
  size?: 'small' | 'medium' | 'large'
}>(), { size: 'small' })

const tagType = computed((): 'success' | 'error' | 'warning' | 'info' | 'default' => {
  switch (props.status?.toLowerCase()) {
    case 'online': case 'up': return 'success'
    case 'offline': case 'down': return 'error'
    case 'degraded': return 'warning'
    case 'maintenance': return 'info'
    default: return 'default'
  }
})

const label = computed(() => {
  const s = props.status?.toLowerCase()
  if (s === 'up') return t('network.shared.status.online')
  if (s === 'down') return t('network.shared.status.offline')
  return props.status ? props.status.charAt(0).toUpperCase() + props.status.slice(1) : t('network.shared.status.unknown')
})
</script>

<template>
  <NTag :type="tagType" :size="size" :bordered="false">
    {{ label }}
  </NTag>
</template>
