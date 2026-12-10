<script setup lang="ts">
// TfoLogo — TelemetryFlow brand mark with two render modes:
//   variant='inline' (sidebar default) → inline official TFO icon SVG
//                                        (teal spokes + orange endpoints +
//                                         center ring with X). Colors are
//                                         brand constants that read well on
//                                         both dark and light surfaces.
//   variant='file'  (auth pages)        → <img> loading the theme-matched
//                                        full wordmark SVG asset.
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useLayoutStore } from '@/platform/stores/layout'
import logoLight from '@/assets/img/tfo-logo-light.svg'
import logoDark from '@/assets/img/tfo-logo-dark.svg'

interface Props {
  size?: number | string
  showWord?: boolean
  showVersion?: boolean
  variant?: 'inline' | 'file'
}

const props = withDefaults(defineProps<Props>(), {
  size: 30,
  showWord: true,
  showVersion: false,
  variant: 'inline',
})

const { resolvedTheme } = storeToRefs(useLayoutStore())

// Platform version (injected by vite from package.json — the source of truth).
const appVersion = (import.meta.env.VITE_APP_VERSION as string) || '2.6.0'

const dimension = computed(() => (typeof props.size === 'number' ? `${props.size}px` : props.size))

// Auth page uses full wordmark — dark-bg shows the light logo and vice versa.
const resolvedLogo = computed(() => (resolvedTheme.value === 'dark' ? logoLight : logoDark))
</script>

<template>
  <span class="tfo-logo">
    <!-- Auth page: full wordmark image -->
    <img
      v-if="variant === 'file'"
      :src="resolvedLogo"
      :width="dimension"
      :height="dimension"
      class="brand-mark brand-mark--img"
      alt="TelemetryFlow logo"
    />

    <!-- Sidebar + everywhere else: official TFO icon (brand-color, theme-agnostic) -->
    <svg
      v-else
      :width="dimension"
      :height="dimension"
      viewBox="0 0 96 96"
      xmlns="http://www.w3.org/2000/svg"
      class="brand-mark brand-mark--inline"
      role="img"
      aria-label="TelemetryFlow"
    >
      <title>TelemetryFlow</title>
      <!-- Teal spokes radiating from center -->
      <g stroke="#0d9488" stroke-width="5" stroke-linecap="round">
        <line x1="48" y1="48" x2="48" y2="14" />
        <line x1="48" y1="48" x2="72" y2="24" />
        <line x1="48" y1="48" x2="82" y2="48" />
        <line x1="48" y1="48" x2="72" y2="72" />
        <line x1="48" y1="48" x2="48" y2="82" />
        <line x1="48" y1="48" x2="24" y2="72" />
        <line x1="48" y1="48" x2="14" y2="48" />
        <line x1="48" y1="48" x2="24" y2="24" />
      </g>
      <!-- Orange circle endpoints -->
      <g fill="none" stroke="#f97316" stroke-width="4">
        <circle cx="48" cy="14" r="8" />
        <circle cx="72" cy="24" r="8" />
        <circle cx="82" cy="48" r="8" />
        <circle cx="72" cy="72" r="8" />
        <circle cx="48" cy="82" r="8" />
        <circle cx="24" cy="72" r="8" />
        <circle cx="14" cy="48" r="8" />
        <circle cx="24" cy="24" r="8" />
      </g>
      <!-- Center ring with X -->
      <circle cx="48" cy="48" r="14" fill="none" stroke="#0d9488" stroke-width="5" />
      <line
        x1="41"
        y1="41"
        x2="55"
        y2="55"
        stroke="#0d9488"
        stroke-width="4"
        stroke-linecap="round"
      />
      <line
        x1="55"
        y1="41"
        x2="41"
        y2="55"
        stroke="#0d9488"
        stroke-width="4"
        stroke-linecap="round"
      />
    </svg>

    <span v-if="showWord" class="brand-text">TelemetryFlow</span>
    <span v-if="showWord && showVersion" class="brand-version">v{{ appVersion }}</span>
  </span>
</template>

<style scoped src="@/platform/styles/components/_tfo-logo.scss"></style>
