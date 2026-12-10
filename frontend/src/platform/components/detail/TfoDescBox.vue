<script setup lang="ts">
// TfoDescBox — standard read-only text display box (SQL, log message, config
// snippet, …). Bordered surface + optional header (icon + label) + monospace
// scrollable body. The Logs-page "full message" look, registered as a
// reusable TFO component.
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'

const props = withDefaults(
  defineProps<{
    /** Read-only text content to display. */
    data: string
    /** Optional header label. Omit for a bare box. */
    label?: string
    /** Header icon (bare name resolves as carbon). */
    icon?: string
    /** Max body height (px) before scrolling. */
    maxHeight?: number
    /** Monospace body font (SQL/code). Set false for prose. */
    mono?: boolean
    /** Wrap long lines (default) instead of horizontal scroll. */
    wrap?: boolean
  }>(),
  {
    label: '',
    icon: 'carbon:document',
    maxHeight: 260,
    mono: true,
    wrap: true,
  },
)
</script>

<template>
  <div class="tfo-desc-box">
    <div
      v-if="label"
      class="tfo-desc-box__head"
    >
      <TfoIcon
        :icon="icon"
        :size="15"
      />
      <span class="tfo-desc-box__label">{{ label }}</span>
    </div>
    <div
      class="tfo-desc-box__body"
      :class="{ 'is-mono': mono, 'is-wrap': wrap }"
      :style="{ maxHeight: `${maxHeight}px` }"
    >
      <pre class="tfo-desc-box__text">{{ data }}</pre>
    </div>
  </div>
</template>

<style scoped lang="scss">
.tfo-desc-box {
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-tertiary);
  overflow: hidden;

  &__head {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px 12px;
    border-bottom: 1px solid var(--border);
    background: var(--bg-section-head, rgba(30, 41, 59, 0.65));
    font-size: 0.75rem;
    font-weight: 600;
    letter-spacing: 0.04em;
    text-transform: uppercase;
    color: var(--text-tertiary);
  }

  &__body {
    overflow-y: auto;

    &.is-mono {
      font-family: var(--font-mono);
    }

    &.is-wrap {
      overflow-x: hidden;
    }
  }

  &__text {
    margin: 0;
    padding: 12px 14px;
    font-size: 12px;
    line-height: 1.5;
    color: var(--text-primary);
    white-space: pre-wrap;
    word-break: break-word;
  }

  &__body:not(.is-wrap) &__text {
    white-space: pre;
    word-break: normal;
  }
}
</style>
