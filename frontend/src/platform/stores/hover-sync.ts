// hover-sync — global toggle that links all TfoChart instances on the page
// so hovering one chart mirrors the crosshair on every other chart at the same x.
//
// Uses ECharts' native connect() / disconnect() via vue-echarts' `group` prop:
//   1. All TfoChart components bind :group="hoverSyncStore.chartGroup"
//   2. toggle() calls connect(GROUP) or disconnect(GROUP)
//   ECharts then mirrors every axis-pointer event to all charts in the group.
import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { connect, disconnect } from 'echarts/core'

const HOVER_SYNC_GROUP = 'tfo-hover-sync'

export const useHoverSyncStore = defineStore('hover-sync', () => {
  const enabled = ref(false)

  const chartGroup = computed(() => enabled.value ? HOVER_SYNC_GROUP : '')

  function toggle() {
    enabled.value = !enabled.value
    if (enabled.value) {
      connect(HOVER_SYNC_GROUP)
    } else {
      disconnect(HOVER_SYNC_GROUP)
    }
  }

  return { enabled, chartGroup, toggle }
})
