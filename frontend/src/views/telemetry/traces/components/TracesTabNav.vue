<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()

const tabs = computed(() => [
  { name: 'traces',    label: t('telemetry.traces.title'),        icon: 'carbon:network-4',        route: '/signals/apm/traces' },
  { name: 'waterfall', label: t('telemetry.traces.waterfall'),    icon: 'carbon:chart-waterfall',  route: '/signals/apm/traces/waterfall' },
  { name: 'flame',     label: t('telemetry.traces.flameGraph'),   icon: 'carbon:assembly-cluster', route: '/signals/apm/traces/flame' },
  { name: 'logs',      label: t('telemetry.traces.relatedLogs'),  icon: 'carbon:catalog', route: '/signals/apm/traces/logs' },
  { name: 'monitor',   label: t('telemetry.traces.redMonitor'),   icon: 'carbon:meter-alt',        route: '/signals/apm/traces/monitor' },
  { name: 'alerts',    label: t('telemetry.traces.alerts.tabLabel'), icon: 'carbon:notification',    route: '/signals/apm/traces/alerts' },
])

const activeTab = computed(() => {
  const p = route.path
  if (p.includes('/waterfall')) return 'waterfall'
  if (p.includes('/flame'))     return 'flame'
  if (p.includes('/monitor'))   return 'monitor'
  if (p.includes('/alerts'))    return 'alerts'
  if (p.includes('/logs'))      return 'logs'
  return 'traces'
})

function handleTabChange(name: string) {
  const tab = tabs.value.find(tb => tb.name === name)
  if (tab) router.push(tab.route)
}
</script>

<template>
  <div class="traces-tabs-card">
    <n-tabs
      :value="activeTab"
      type="segment"
      animated
      class="traces-tabs"
      @update:value="handleTabChange"
    >
      <n-tab-pane
        v-for="tab in tabs"
        :key="tab.name"
        :name="tab.name"
        display-directive="show"
      >
        <template #tab>
          <div class="tab-label">
            <TfoIcon :icon="tab.icon" class="tab-icon" />
            <span>{{ tab.label }}</span>
          </div>
        </template>
      </n-tab-pane>
    </n-tabs>
  </div>
</template>
