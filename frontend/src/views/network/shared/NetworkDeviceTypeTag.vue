<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { NTag } from 'naive-ui'

const { t } = useI18n()

const props = withDefaults(defineProps<{
  type: string
  size?: 'small' | 'medium'
}>(), { size: 'small' })

const tagType = computed((): 'primary' | 'success' | 'warning' | 'error' | 'info' | 'default' => {
  switch (props.type?.toLowerCase()) {
    case 'router': return 'primary'
    case 'switch': return 'info'
    case 'firewall': return 'error'
    case 'access-point': case 'access_point': return 'success'
    case 'load-balancer': case 'load_balancer': return 'warning'
    case 'wlc': return 'success'
    case 'ids-ips': return 'error'
    case 'vpn-gateway': return 'warning'
    case 'proxy': return 'info'
    case 'network-tap': return 'default'
    case 'ot-gateway': return 'warning'
    default: return 'default'
  }
})

const label = computed(() => {
  const map: Record<string, string> = {
    router: t('network.shared.deviceType.router'),
    switch: t('network.shared.deviceType.switch'),
    firewall: t('network.shared.deviceType.firewall'),
    'access-point': t('network.shared.deviceType.accessPoint'),
    access_point: t('network.shared.deviceType.accessPoint'),
    'load-balancer': t('network.shared.deviceType.loadBalancer'),
    load_balancer: t('network.shared.deviceType.loadBalancer'),
    wlc: t('network.shared.deviceType.wlc'),
    'ids-ips': t('network.shared.deviceType.idsIps'),
    'vpn-gateway': t('network.shared.deviceType.vpnGateway'),
    proxy: t('network.shared.deviceType.proxy'),
    'network-tap': t('network.shared.deviceType.networkTap'),
    'ot-gateway': t('network.shared.deviceType.otGateway'),
  }
  return map[props.type?.toLowerCase()] ?? props.type ?? t('network.shared.deviceType.other')
})
</script>

<template>
  <NTag :type="tagType" :size="size" :bordered="false">
    {{ label }}
  </NTag>
</template>
