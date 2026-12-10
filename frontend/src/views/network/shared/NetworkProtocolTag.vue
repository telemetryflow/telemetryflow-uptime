<script setup lang="ts">
import { computed } from 'vue'
import { NTag } from 'naive-ui'

const props = withDefaults(defineProps<{
  protocol: string
  size?: 'small'
}>(), { size: 'small' })

const tagType = computed((): 'primary' | 'info' | 'warning' | 'success' | 'default' => {
  switch (props.protocol?.toLowerCase()) {
    case 'snmp-v3': return 'success'
    case 'snmp-v2c': return 'info'
    case 'netconf': case 'restconf': return 'primary'
    case 'ssh': return 'warning'
    case 'api': return 'info'
    case 'agent': return 'success'
    case 'icmp': return 'default'
    default: return 'default'
  }
})
</script>

<template>
  <NTag :type="tagType" :size="size" :bordered="false">
    {{ protocol }}
  </NTag>
</template>
