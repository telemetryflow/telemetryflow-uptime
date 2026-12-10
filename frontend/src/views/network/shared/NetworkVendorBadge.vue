<script setup lang="ts">
import { computed } from 'vue'
import { TfoIcon } from '@/platform'

const props = defineProps<{ vendor: string }>()

const icon = computed(() => {
  switch (props.vendor?.toLowerCase()) {
    case 'cisco': return 'carbon:router'
    case 'juniper': return 'carbon:network-enterprise'
    case 'arista': return 'carbon:network-3'
    case 'palo alto': return 'carbon:security'
    case 'fortinet': return 'carbon:firewall'
    case 'f5': return 'carbon:load-balancer-network'
    case 'hpe': case 'aruba': return 'carbon:network-4'
    case 'ubiquiti': return 'carbon:wifi'
    case 'mikrotik': return 'carbon:network-2'
    case 'dell': return 'carbon:server'
    default: return 'carbon:network-1'
  }
})
</script>

<template>
  <span class="network-vendor-badge">
    <TfoIcon :icon="icon" :width="14" />
    <span>{{ vendor }}</span>
  </span>
</template>
