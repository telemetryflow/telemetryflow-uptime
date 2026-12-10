<script setup lang="ts">
// TfoTimeRangePicker — absolute time range form embedded in the time menu.
// Per NEW-MENUS.md: From/To absolute fields with quick preset selection.
import { ref } from 'vue'
import { useTimeRangeStore } from '@/platform/stores/time-range'

const timeStore = useTimeRangeStore()
const fromTime = ref('')
const toTime = ref('')

function toIsoLocal(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function applyAbsolute() {
  if (fromTime.value && toTime.value) {
    // For the demo we just close — real impl will set absolute range in store
    console.log('Apply absolute', { from: fromTime.value, to: toTime.value })
  }
}

function initDefaults() {
  fromTime.value = toIsoLocal(timeStore.fromTime)
  toTime.value = toIsoLocal(timeStore.toTime)
}

initDefaults()
</script>

<template>
  <div class="tfo-trp">
    <div class="tfo-menu__label">Absolute time range</div>
    <div class="tfo-trp__row">
      <label>
        <span>From</span>
        <input v-model="fromTime" type="datetime-local" class="tfo-input" />
      </label>
    </div>
    <div class="tfo-trp__row">
      <label>
        <span>To</span>
        <input v-model="toTime" type="datetime-local" class="tfo-input" />
      </label>
    </div>
    <button class="tfo-btn is-primary is-sm is-block" @click="applyAbsolute">Apply</button>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-time-range-picker.scss"></style>
