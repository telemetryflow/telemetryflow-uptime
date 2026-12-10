<script setup lang="ts">
// TfoShortcutTabs — shared cross-page shortcut rail (APM Traces
// TracesTabNav pattern, generalized). Renders a segmented NTabs rail that
// navigates between related surfaces — used before the Card Stat Panel.
//
// Usage:
//   <TfoShortcutTabs
//     :tabs="[
//       { name: 'alerts', label: 'Alerts', icon: 'carbon:warning-alt', route: '/operations/alerts' },
//       ...
//     ]"
//   />
//
// Active tab is derived from route-path matching (longest-suffix match).
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'

export interface ShortcutTab {
  name: string
  label: string
  icon: string
  route: string
}

const props = defineProps<{ tabs: ShortcutTab[] }>()

const route = useRoute()
const router = useRouter()

const activeTab = computed(() => {
  const p = route.path
  // Longest route-suffix match wins so '/alerts/rules' beats '/alerts'
  let best = props.tabs[0]?.name ?? ''
  let bestLen = -1
  for (const tab of props.tabs) {
    if (p.startsWith(tab.route) && tab.route.length > bestLen) {
      best = tab.name
      bestLen = tab.route.length
    }
  }
  return best
})

function handleTabChange(name: string) {
  const tab = props.tabs.find((tb) => tb.name === name)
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
