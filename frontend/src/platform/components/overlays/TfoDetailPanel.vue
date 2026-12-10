<script setup lang="ts">
// TfoDetailPanel — right-side drawer. min-width 1028px per directive #9.
// Provides head, stats, body, foot slots. Optional `loading` renders a
// pulsing skeleton in place of the body slot so the drawer is never blank
// while the consumer's data is still arriving.
//
// Perf: the aside itself stays in the DOM (translated off-screen) so the
// slide transition keeps working, but the slot CONTENT is only mounted
// while the panel is open. Heavy consumers (charts, JSON viewers, event
// timelines) therefore no longer render eagerly on page load nor re-render
// on data ticks while the panel is closed. Content stays mounted briefly
// during the close transition so the slide-out is not blank.
import { ref, watch, onUnmounted } from 'vue'
import { useLayoutStore } from '@/platform/stores/layout'

interface Props {
  /** Title text. Optional when a `#title` slot is provided instead. */
  title?: string
  /** Optional caption line under the title (Right Panel standard: title + subtitle). */
  subtitle?: string
  icon?: string
  loading?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  title: "",
  subtitle: undefined,
  icon: undefined,
  loading: false,
})

const SKELETON_BAR_COUNT = 6

// Must cover the --tfo-t-slow slide transition so content is visible while closing.
const CLOSE_UNMOUNT_DELAY_MS = 400

const layoutStore = useLayoutStore()

// Mount content immediately on open; defer unmount until the close slide ends.
const contentMounted = ref(layoutStore.detailPanelOpen)
let unmountTimer: ReturnType<typeof setTimeout> | null = null

watch(
  () => layoutStore.detailPanelOpen,
  (open) => {
    if (unmountTimer) {
      clearTimeout(unmountTimer)
      unmountTimer = null
    }
    if (open) {
      contentMounted.value = true
    } else {
      unmountTimer = setTimeout(() => {
        contentMounted.value = false
        unmountTimer = null
      }, CLOSE_UNMOUNT_DELAY_MS)
    }
  },
)

onUnmounted(() => {
  if (unmountTimer) clearTimeout(unmountTimer)
})

function close() {
  layoutStore.toggleDetailPanel(false)
}
</script>

<template>
  <Teleport to="body">
    <div
      class="detail-panel__backdrop"
      :class="{ 'is-open': layoutStore.detailPanelOpen }"
      @click="close"
    />
    <aside
      class="detail-panel"
      :class="{ 'is-open': layoutStore.detailPanelOpen }"
    >
      <header class="detail-panel__head">
        <TfoIcon
          v-if="icon"
          :icon="icon"
          :size="22"
        />
        <div class="title-group">
          <span class="title"><slot name="title">{{ title }}</slot></span>
          <!-- Optional caption line (Right Panel standard: title + subtitle). -->
          <span
            v-if="subtitle"
            class="subtitle"
            :title="subtitle"
          >{{ subtitle }}</span>
          <!-- Optional second line: request/query context rendered as a
               code-styled chip (bordered monospace, ellipsis, tooltip via
               native title attr). -->
          <span
            v-if="$slots['title-extra']"
            class="title-extra"
          >
            <slot name="title-extra" />
          </span>
        </div>
        <button
          class="icon-btn close"
          @click="close"
        >
          <TfoIcon
            icon="carbon:close"
            :size="18"
          />
        </button>
      </header>

      <div
        v-if="contentMounted && $slots.stats"
        class="detail-panel__stats"
      >
        <slot name="stats" />
      </div>

      <div class="detail-panel__body">
        <template v-if="contentMounted">
          <div
            v-if="props.loading"
            class="detail-panel__skeleton-group"
            role="status"
            aria-live="polite"
            aria-busy="true"
          >
            <div
              v-for="i in SKELETON_BAR_COUNT"
              :key="i"
              class="detail-panel__skeleton"
            />
          </div>
          <slot v-else />
        </template>
      </div>

      <footer
        v-if="contentMounted && $slots.foot"
        class="detail-panel__foot"
      >
        <slot name="foot" />
      </footer>
    </aside>
  </Teleport>
</template>

<style scoped lang="scss" src="@/platform/styles/components/_tfo-detail-panel.scss"></style>
