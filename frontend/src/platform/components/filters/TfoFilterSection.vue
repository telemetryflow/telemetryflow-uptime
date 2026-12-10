<script setup lang="ts">
// TfoFilterSection — the GLOBAL design for a "filters" panel across features
// (traces, logs, exemplars, correlations, infra, DB monitoring, …). A titled
// container with a header bar whose background is intentionally distinct from
// the body and adapts to light/dark theme, plus a slot for filter controls.
//
//   <TfoFilterSection title="Filters" icon="filter">
//     <template #actions><TfoButton size="sm">Reset</TfoButton></template>
//     <!-- filter controls (selects, inputs, pills) -->
//   </TfoFilterSection>
//
// Collapsible when `collapsible` is set. All styling lives in the external
// stylesheet — no scoped styles here (design-system rule).
import { ref } from 'vue'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'

interface Props {
  /** Header title. Omit for a header with only the actions slot. */
  title?: string
  /** Optional leading icon (bare name resolves as carbon). */
  icon?: string
  /** Allow the body to collapse via a chevron toggle. */
  collapsible?: boolean
  /** Initial collapsed state (only meaningful with `collapsible`). */
  defaultCollapsed?: boolean
}
const props = withDefaults(defineProps<Props>(), {
  title: '',
  icon: 'filter',
  collapsible: false,
  defaultCollapsed: false,
})

const collapsed = ref(props.collapsible && props.defaultCollapsed)
function toggle() {
  if (props.collapsible) collapsed.value = !collapsed.value
}
</script>

<template>
  <section class="tfo-filter-section">
    <header
      class="tfo-filter-section__header"
      :class="{ 'is-clickable': collapsible }"
      @click="toggle"
    >
      <TfoIcon
        v-if="collapsible"
        icon="chevron-down"
        :size="16"
        class="tfo-filter-section__chevron"
        :class="{ 'is-collapsed': collapsed }"
      />
      <TfoIcon
        v-if="icon"
        :icon="icon"
        :size="15"
        class="tfo-filter-section__icon"
      />
      <span
        v-if="title"
        class="tfo-filter-section__title"
      >{{ title }}</span>
      <div
        class="tfo-filter-section__actions"
        @click.stop
      >
        <slot name="actions" />
      </div>
    </header>
    <div
      v-show="!collapsed"
      class="tfo-filter-section__body"
    >
      <slot />
    </div>
  </section>
</template>

<style scoped src="@/platform/styles/components/_tfo-filter-section.scss"></style>
