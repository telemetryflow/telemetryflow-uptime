<script setup lang="ts">
// DefaultLayout — the main app shell. Sidebar + Topbar + <RouterView/> + DetailPanel
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useLayoutStore } from '@/platform/stores/layout'
import { useTimeRangeStore, REFRESH_INTERVALS } from '@/platform/stores/time-range'
import { useAppStore } from '@/store'
import TfoSidebar from '@/platform/components/navigation/TfoSidebar.vue'
import TfoTopbar from '@/platform/components/navigation/TfoTopbar.vue'

const layoutStore = useLayoutStore()
const { state: layoutState, mobileSidebarOpen } = storeToRefs(layoutStore)
const route = useRoute()
const contentEl = ref<HTMLElement>()

const shellClass = computed(() => ({
  'app-shell': true,
  'is-collapsed': layoutState.value.sidebarCollapsed,
  'is-mobile-open': mobileSidebarOpen.value,
}))

// ── Ctrl+K / Cmd+K → open command palette ────────────────────────────────────
function onGlobalKeydown(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
    e.preventDefault()
    layoutStore.toggleCommandPalette(true)
  }
}
onMounted(() => window.addEventListener('keydown', onGlobalKeydown))
onUnmounted(() => window.removeEventListener('keydown', onGlobalKeydown))

// ── Bridge: timeRangeStore → appStore.globalTimeRange ────────────────────────
// The platform topbar writes to timeRangeStore; legacy views (home, K8S, etc.)
// watch appStore.globalTimeRange. Keeping them in sync here avoids touching
// every view individually.
const timeStore = useTimeRangeStore()
const appStore = useAppStore()

watch(
  [() => timeStore.fromTime, () => timeStore.toTime],
  ([from, to]) => {
    appStore.setTimeRange(from.getTime(), to.getTime())
  },
  { immediate: true },
)

// ── Bridge: timeRangeStore.refresh → appStore.refreshInterval (ms) ───────────
// The topbar auto-refresh writes timeStore.refresh (an id like '5m'); appStore
// holds the interval in ms and drives every view's auto-refresh + the metrics
// "Step" badge. Without this, changing auto-refresh never reached appStore.
watch(
  () => timeStore.refresh,
  (r) => {
    const ms = REFRESH_INTERVALS.find((i) => i.id === r)?.ms ?? 0
    appStore.setRefreshInterval(ms)
  },
  { immediate: true },
)

// Scroll the content area to top on every route change
watch(
  () => route.path,
  () => {
    if (contentEl.value) {
      contentEl.value.scrollTop = 0
    }
  },
)
</script>

<template>
  <div :class="shellClass">
    <TfoSidebar />
    <div class="main">
      <TfoTopbar />
      <main ref="contentEl" class="content">
        <RouterView />
      </main>
    </div>
  </div>
</template>

<style scoped src="@/platform/styles/layouts/_default-layout.scss"></style>
