<script setup lang="ts">
// TfoStepper — theme-aware wizard step indicator (tokens only, no naive-ui chrome).
// Renders numbered step circles (done → check icon, active → highlighted, future →
// disabled) with connectors. Clicking a completed step navigates back to it.
// Styling lives in @/platform/styles/components/_tfo-stepper.scss.
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'

interface Props {
  /** Ordered step labels (already i18n-translated by the caller). */
  steps: string[]
  /** Zero-based index of the active step (v-model). */
  current: number
  /** Allow clicking a completed step to jump back (default true). */
  allowBack?: boolean
  /** Accessible label for the step nav. */
  ariaLabel?: string
}
const props = withDefaults(defineProps<Props>(), {
  allowBack: true,
  ariaLabel: 'progress steps',
})
const emit = defineEmits<{ 'update:current': [index: number] }>()

function goTo(index: number): void {
  if (props.allowBack && index < props.current) emit('update:current', index)
}
</script>

<template>
  <nav class="tfo-stepper" :aria-label="ariaLabel">
    <template v-for="(s, i) in steps" :key="i">
      <button
        type="button"
        class="tfo-stepper__step"
        :class="{ 'is-active': i === current, 'is-done': i < current }"
        :disabled="i > current || (!allowBack && i < current)"
        :aria-current="i === current ? 'step' : undefined"
        @click="goTo(i)"
      >
        <span class="tfo-stepper__index">
          <TfoIcon v-if="i < current" icon="carbon:checkmark" :size="14" />
          <template v-else>{{ i + 1 }}</template>
        </span>
        <span class="tfo-stepper__label">{{ s }}</span>
      </button>
      <span
        v-if="i < steps.length - 1"
        class="tfo-stepper__connector"
        :class="{ 'is-done': i < current }"
      />
    </template>
  </nav>
</template>

<style scoped src="@/platform/styles/components/_tfo-stepper.scss"></style>
