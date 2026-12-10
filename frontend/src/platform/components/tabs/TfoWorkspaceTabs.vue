<script setup lang="ts">
/**
 * TfoWorkspaceTabs — a compact horizontal, browser-style tab strip for
 * workspace surfaces that hold several parallel sessions (e.g. the LLM
 * Playground's comparison tabs). Each tab shows a title + close affordance;
 * a trailing "+" opens a new tab. Presentational only — state is owned by the
 * caller via props + events. Styling lives in the external stylesheet
 * (no styles in the SFC).
 */
import TfoIcon from "../icons/TfoIcon.vue";

interface WorkspaceTab {
  id: string;
  title: string;
}

withDefaults(
  defineProps<{
    tabs: WorkspaceTab[];
    activeId: string;
    /** Tooltip/aria for the new-tab affordance. */
    newLabel?: string;
    /** Allow closing tabs (hidden when only one remains is handled by caller). */
    closable?: boolean;
  }>(),
  { newLabel: "", closable: true },
);

const emit = defineEmits<{
  select: [id: string];
  close: [id: string];
  new: [];
}>();
</script>

<template>
  <div class="tfo-workspace-tabs" role="tablist">
    <button
      v-for="tab in tabs"
      :key="tab.id"
      type="button"
      class="tfo-workspace-tabs__tab"
      :class="{ 'is-active': tab.id === activeId }"
      role="tab"
      :aria-selected="tab.id === activeId"
      @click="emit('select', tab.id)"
    >
      <span class="tfo-workspace-tabs__title">{{ tab.title }}</span>
      <span
        v-if="closable"
        class="tfo-workspace-tabs__close"
        :aria-label="`close ${tab.title}`"
        @click.stop="emit('close', tab.id)"
      >
        <TfoIcon icon="carbon:close" :size="12" />
      </span>
    </button>

    <button
      type="button"
      class="tfo-workspace-tabs__new"
      :aria-label="newLabel"
      :title="newLabel"
      @click="emit('new')"
    >
      <TfoIcon icon="carbon:add" :size="16" />
    </button>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-workspace-tabs.scss"></style>
