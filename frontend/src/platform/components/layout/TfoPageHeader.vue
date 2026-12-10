<script setup lang="ts">
// TfoPageHeader — standardized page header with icon, title, subtitle, actions slot.
// Per NEW-MENUS.md: title font is larger than subtitle; both come from page slot.
import { computed, watch, onUnmounted } from 'vue'
import { useLayoutStore } from '@/platform/stores/layout'
import { useNavigation } from '@/platform/navigation/useNavigation'
import { config } from '@/config'

interface Props {
  title: string
  subtitle?: string
  icon?: string
  /** Optional breadcrumbs above the title */
  breadcrumbs?: Array<{ label: string; to?: string }>
}
const props = defineProps<Props>()

// Page-header icon MUST match the side-menu icon (uniform across the app). The
// active nav item's icon (same source the left menu renders) is AUTHORITATIVE and
// takes priority over any per-page `icon`, so a page can never drift from its menu
// entry. The explicit `icon` prop is only a fallback for routes with no nav match
// (e.g. standalone pages not present in the sidebar).
const { activeIcon } = useNavigation()
const resolvedIcon = computed(() => activeIcon.value || props.icon || undefined)

// Publish the page title so TfoTopbar can mirror it. Cleared on unmount so the
// top bar falls back to the nav label between page transitions.
const layoutStore = useLayoutStore()
watch(
  () => props.title,
  (t) => {
    layoutStore.setPageTitle(t)
    // Sync the browser tab with the page-header title (authoritative), so the
    // tab reads "Page Title | TELEMETRYFLOW" — not the route meta title which
    // can drift (e.g. "AI Assistant" vs "AI Assistant (BYOLLM)").
    document.title = t ? `${t} | ${config.appTitle}` : config.appTitle
  },
  { immediate: true },
)
onUnmounted(() => layoutStore.setPageTitle(''))
</script>

<template>
  <div class="page-header">
    <div v-if="$slots.prepend" class="page-header__prepend">
      <slot name="prepend" />
    </div>
    <div class="page-header__titles">
      <nav v-if="breadcrumbs && breadcrumbs.length" class="page-header__crumbs">
        <template v-for="(c, i) in breadcrumbs" :key="i">
          <RouterLink v-if="c.to" :to="c.to" class="crumb">{{ c.label }}</RouterLink>
          <span v-else class="crumb crumb--current">{{ c.label }}</span>
          <TfoIcon
            v-if="i < breadcrumbs.length - 1"
            icon="carbon:chevron-right"
            :size="12"
            class="crumb-sep"
          />
        </template>
      </nav>
      <h1 class="page-title">
        <TfoIcon v-if="resolvedIcon" :icon="resolvedIcon" :size="26" />
        <span>{{ title }}</span>
      </h1>
      <div v-if="$slots.subtitle" class="page-subtitle"><slot name="subtitle" /></div>
      <p v-else-if="subtitle" class="page-subtitle">{{ subtitle }}</p>
    </div>
    <div v-if="$slots.actions" class="page-header__actions">
      <slot name="actions" />
    </div>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-page-header.scss"></style>
