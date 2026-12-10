<script setup lang="ts">
// TfoIcon — global reusable icon component.
// Resolution order (all offline — no CDN/API):
//   1. The hand-tuned brand SVGs bundled in icon-svg.ts (radial-spoke marks,
//      crosshair, etc.) — rendered inline, synchronous, priority.
//   2. The full Iconify library, bundled offline via @iconify-json/* collections
//      (carbon eager, others lazy — see offline-icons.ts). Restores the
//      ~thousands of icons the app uses (carbon/mdi/simple-icons/ph/ion/logos)
//      that the 121-icon brand bundle alone could not cover.
import { computed, ref, watchEffect } from 'vue'
import { Icon as IconifyIcon } from '@iconify/vue'
import { getIconSvg, hasBundledIcon } from '@/platform/icons/icon-svg'
import { resolveIconAlias } from '@/platform/icons/icon-aliases'
import { ensureIconCollection, isCollectionReady } from '@/platform/icons/offline-icons'

interface Props {
  /** Icon name. Bare names (e.g. "dashboard") resolve as carbon by default;
   *  prefixed names (e.g. "mdi:database", "simple-icons:redis") pass through. */
  icon: string
  /** Pixel size. Default 16. */
  size?: number | string
  /** Override color (CSS color). Defaults to currentColor (inherits text color). */
  color?: string
  /** Accessible label. When omitted, aria-hidden="true" is set. */
  label?: string
}

const props = withDefaults(defineProps<Props>(), {
  size: 16,
})

// 1. Brand bundle (priority).
const bundled = computed(() => (hasBundledIcon(props.icon) ? getIconSvg(props.icon) : null))

// 2. Full Iconify name for the fallback path — bare names default to carbon,
//    and names known to be absent from their collection (legacy/renamed
//    Carbon names, carbon:logo-*) are remapped to verified equivalents so
//    dead names never render as empty gaps.
const iconifyName = computed(() => {
  const raw = props.icon.includes(':') ? props.icon : `carbon:${props.icon}`
  const [prefix, ...rest] = raw.split(':')
  const name = rest.join(':')
  // The alias table (CARBON_ALIASES) only maps DEAD **Carbon** names to valid
  // Carbon (or cross-collection) equivalents. Applying it to other collections
  // corrupted valid names — e.g. `mdi:server` → `mdi:bare-metal-server`
  // (Carbon-only, absent from mdi) → blank icon. Scope aliasing to carbon only.
  const aliased = prefix === 'carbon' ? resolveIconAlias(name) : name
  // Alias targets may be cross-collection (e.g. 'logos:docker-icon') — those
  // replace the full name; same-collection targets keep the original prefix.
  return aliased.includes(':') ? aliased : `${prefix}:${aliased}`
})
const iconifyPrefix = computed(() => iconifyName.value.split(':')[0])

// Lazily register the needed collection; gate rendering so we never trigger an
// Iconify API lookup for a not-yet-loaded prefix (offline guarantee).
const ready = ref(false)
watchEffect(() => {
  if (bundled.value) return
  const prefix = iconifyPrefix.value
  if (isCollectionReady(prefix)) {
    ready.value = true
    return
  }
  ready.value = false
  void ensureIconCollection(prefix).then(() => {
    if (iconifyPrefix.value === prefix) ready.value = true
  })
})

const sizeCss = computed(() =>
  typeof props.size === 'number' ? `${props.size}px` : props.size,
)
const wrapStyle = computed(() => ({
  width: sizeCss.value,
  height: sizeCss.value,
  color: props.color || undefined,
}))
</script>

<template>
  <span
    class="tfo-icon"
    :style="wrapStyle"
    :role="label ? 'img' : undefined"
    :aria-label="label"
    :aria-hidden="label ? undefined : 'true'"
  >
    <span
      v-if="bundled"
      class="tfo-icon__svg"
      v-html="bundled"
    />
    <IconifyIcon
      v-else-if="ready"
      :icon="iconifyName"
      width="100%"
      height="100%"
    />
  </span>
</template>

<style scoped src="@/platform/styles/components/_tfo-icon.scss"></style>
