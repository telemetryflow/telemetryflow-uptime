<script setup lang="ts">
// TfoButton — primary/secondary/ghost/danger + semantic info/warning/success
// variants. Built on TFO tokens.
import { computed } from 'vue'
type Variant =
  | 'primary'
  | 'secondary'
  | 'ghost'
  | 'danger'
  | 'info'
  | 'warning'
  | 'success'
type Size = 'md' | 'sm'

interface Props {
  variant?: Variant
  size?: Size
  block?: boolean
  disabled?: boolean
  /** Async in-flight: shows a spinner in the icon-left slot and blocks clicks
   *  (button mode only — link modes ignore it). */
  loading?: boolean
  type?: 'button' | 'submit' | 'reset'
  to?: string // router-link mode
  href?: string // external link
  /** Icon-only button (back arrow, nav chevrons): drops the 140px action
   *  min-width so it renders as a compact square hit-target. */
  iconOnly?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  variant: 'secondary',
  size: 'md',
  type: 'button',
  iconOnly: false,
  loading: false,
})

const variantClass = computed(() => `is-${props.variant}`)
const sizeClass = computed(() => (props.size === 'sm' ? 'is-sm' : ''))
const blockClass = computed(() => (props.block ? 'is-block' : ''))
const iconOnlyClass = computed(() => (props.iconOnly ? 'is-icon-only' : ''))
// Loading counts as disabled so the button can't be re-clicked mid-request.
const isBlocked = computed(() => props.disabled || props.loading)
const disabledClass = computed(() => (isBlocked.value ? 'is-disabled' : ''))
const loadingClass = computed(() => (props.loading ? 'is-loading' : ''))
</script>

<template>
  <RouterLink v-if="to" :to="to" class="tfo-btn" :class="[variantClass, sizeClass, blockClass, iconOnlyClass]">
    <slot name="icon-left" />
    <slot />
    <slot name="icon-right" />
  </RouterLink>
  <a
    v-else-if="href"
    :href="href"
    class="tfo-btn"
    :class="[variantClass, sizeClass, blockClass, iconOnlyClass]"
    target="_blank"
    rel="noopener"
  >
    <slot name="icon-left" />
    <slot />
    <slot name="icon-right" />
  </a>
  <button
    v-else
    :type="type"
    class="tfo-btn"
    :class="[variantClass, sizeClass, blockClass, iconOnlyClass, disabledClass, loadingClass]"
    :disabled="isBlocked"
  >
    <span v-if="loading" class="tfo-btn__spinner" aria-hidden="true" />
    <slot v-else name="icon-left" />
    <slot />
    <slot name="icon-right" />
  </button>
</template>
