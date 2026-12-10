// =============================================================================
// Tour Store — guided tour state. Demo-only; production will hook into the
// platform's onboarding service.
// =============================================================================

import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

export interface TourStep {
  id: string
  target: string // CSS selector
  title: string
  body: string
  page?: string // route path that must be active
}

export const useTourStore = defineStore('tfo-tour', () => {
  const step = ref(0)
  const active = ref(false)
  const steps = ref<TourStep[]>([])

  const current = computed(() => steps.value[step.value] ?? null)
  const isFirst = computed(() => step.value === 0)
  const isLast = computed(() => step.value >= steps.value.length - 1)
  const progress = computed(() =>
    steps.value.length ? Math.round(((step.value + 1) / steps.value.length) * 100) : 0,
  )

  function start(stepsList: TourStep[]) {
    steps.value = stepsList
    step.value = 0
    active.value = true
  }

  function next() {
    if (step.value < steps.value.length - 1) step.value++
    else active.value = false
  }

  function back() {
    if (step.value > 0) step.value--
  }

  function skip() {
    active.value = false
  }

  function goTo(index: number) {
    if (index >= 0 && index < steps.value.length) {
      step.value = index
    }
  }

  return { step, active, steps, current, isFirst, isLast, progress, start, next, back, skip, goTo }
})
