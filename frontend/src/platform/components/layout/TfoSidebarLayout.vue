<script setup lang="ts">
import { computed } from "vue";
// TfoSidebarLayout — two-pane layout: a sticky, collapsible left sidebar next
// to a stacked main content column. Used by filter-driven pages (traces search,
// logs discover, etc.). Styling lives in _tfo-sidebar-layout.scss (no inline CSS).
interface Props {
  /** Collapsed sidebar rail width vs full width is handled by the `collapsed` flag. */
  collapsed?: boolean
  /** Sidebar width in px when expanded. Default 280. */
  sidebarWidth?: number
}
const props = withDefaults(defineProps<Props>(), {
  collapsed: false,
  sidebarWidth: 280,
})

const sidebarStyle = computed(() => ({
  '--tfo-sidebar-w': `${props.sidebarWidth}px`,
}))
</script>

<template>
  <div class="tfo-sidebar-layout" :style="sidebarStyle">
    <aside class="tfo-sidebar-layout__aside" :class="{ 'is-collapsed': collapsed }">
      <slot name="sidebar" />
    </aside>
    <div class="tfo-sidebar-layout__main">
      <slot />
    </div>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-sidebar-layout.scss"></style>
