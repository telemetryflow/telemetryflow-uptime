<script setup lang="ts">
// TfoSearchPanel — GLOBAL search/filter panel shell. The complex-input sibling
// of TfoFacetSidebar: same collapsible header (title + icon + Clear + collapse
// chevron), but the body is a free-form slot for rich inputs (selects, number
// ranges, tag builders, …) plus an optional footer slot for the primary action.
// Designed to sit inside a TfoCard / TfoSidebarLayout (which own positioning).
//
//   <TfoSearchPanel :collapsed="collapsed" @update:collapsed="…" @clear="reset">
//     <!-- complex form inputs -->
//     <template #footer><TfoButton block>Find</TfoButton></template>
//   </TfoSearchPanel>
//
// All styling lives in the external stylesheet — no scoped styles here.
import { NButton } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";

interface Props {
  title?: string;
  icon?: string;
  collapsed?: boolean;
  collapsible?: boolean;
  showClear?: boolean;
  clearLabel?: string;
}
withDefaults(defineProps<Props>(), {
  title: "Search",
  icon: "search",
  collapsed: false,
  collapsible: true,
  showClear: true,
  clearLabel: "Clear",
});

const emit = defineEmits<{
  "update:collapsed": [value: boolean];
  clear: [];
}>();
</script>

<template>
  <div class="tfo-search-panel" :class="{ 'is-collapsed': collapsed }">
    <div class="tfo-search-panel__header">
      <div class="tfo-search-panel__title">
        <TfoIcon :icon="icon" class="title-icon" />
        <span v-if="!collapsed">{{ title }}</span>
      </div>
      <div class="tfo-search-panel__actions">
        <slot name="actions" />
        <NButton
          v-if="showClear && !collapsed"
          size="tiny"
          quaternary
          @click="emit('clear')"
        >
          <template #icon><TfoIcon icon="reset" /></template>
          {{ clearLabel }}
        </NButton>
        <NButton
          v-if="collapsible"
          size="tiny"
          quaternary
          @click="emit('update:collapsed', !collapsed)"
        >
          <template #icon>
            <TfoIcon :icon="collapsed ? 'chevron-right' : 'chevron-left'" />
          </template>
        </NButton>
      </div>
    </div>

    <template v-if="!collapsed">
      <div class="tfo-search-panel__body">
        <slot />
      </div>
      <div v-if="$slots.footer" class="tfo-search-panel__footer">
        <slot name="footer" />
      </div>
    </template>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-search-panel.scss"></style>
