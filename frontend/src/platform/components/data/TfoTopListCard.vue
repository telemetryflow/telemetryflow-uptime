<script setup lang="ts">
// TfoTopListCard — Datadog-style "Top List": ranked horizontal bars with
// label, value, percentage fill, optional trend arrow. Click a row to
// deep-link into the relevant feature page.
import { computed } from 'vue'

export interface TopListItem {
  label: string
  value: number
  /** Pre-formatted value shown on the right (falls back to raw value). */
  displayValue?: string
  /** 0-100 fill of the ranked bar. */
  percent: number
  trend?: 'up' | 'down' | 'flat'
  color?: string
  /** Secondary muted line under the label (e.g. interface name). */
  sublabel?: string
}

interface Props {
  title: string
  icon?: string
  items: TopListItem[]
  loading?: boolean
  emptyText?: string
  /** Default bar color when an item has none. */
  color?: string
  /**
   * When set, the list body becomes a fixed-height scroll viewport this many
   * rows tall (min = max), so the card never shrinks below N rows and scrolls
   * once more than N rows are present.
   */
  maxVisibleRows?: number
}

const props = withDefaults(defineProps<Props>(), {
  icon: 'carbon:chart-bar',
  loading: false,
  emptyText: 'No data available',
  color: 'var(--primary)',
})

const emit = defineEmits<{ 'item-click': [item: TopListItem, index: number] }>()

const SKELETON_ROWS = 5

const bodyStyle = computed(() =>
  props.maxVisibleRows
    ? { '--tfo-toplist-visible-rows': String(props.maxVisibleRows) }
    : undefined,
)

const ranked = computed(() =>
  props.items.map((item, i) => ({
    ...item,
    rank: i + 1,
    fill: Math.max(0, Math.min(100, item.percent)),
    barColor: item.color ?? props.color,
  })),
)

function trendIcon(trend?: 'up' | 'down' | 'flat'): string {
  if (trend === 'up') return 'carbon:arrow-up'
  if (trend === 'down') return 'carbon:arrow-down'
  return 'carbon:subtract'
}
</script>

<template>
  <section class="tfo-toplist">
    <header class="tfo-toplist__head">
      <TfoIcon :icon="icon" :size="16" />
      <span class="tfo-toplist__title">{{ title }}</span>
      <div class="tfo-toplist__actions"><slot name="actions" /></div>
    </header>

    <div v-if="loading" class="tfo-toplist__body" aria-busy="true">
      <div v-for="i in SKELETON_ROWS" :key="i" class="tfo-toplist__skeleton" />
    </div>

    <div v-else-if="ranked.length === 0" class="tfo-toplist__empty">
      <TfoIcon icon="carbon:chart-bar" :size="24" />
      <span>{{ emptyText }}</span>
    </div>

    <div
      v-else
      class="tfo-toplist__body"
      :class="{ 'is-scrollable': maxVisibleRows }"
      :style="bodyStyle"
    >
      <button
        v-for="(item, i) in ranked"
        :key="`${item.label}-${i}`"
        type="button"
        class="tfo-toplist__row"
        @click="emit('item-click', item, i)"
      >
        <span class="tfo-toplist__rank">{{ item.rank }}</span>
        <span class="tfo-toplist__meta">
          <span class="tfo-toplist__label-row">
            <span class="tfo-toplist__label">{{ item.label }}</span>
            <span
              v-if="item.trend"
              class="tfo-toplist__trend"
              :class="`is-${item.trend}`"
            >
              <TfoIcon :icon="trendIcon(item.trend)" :size="11" />
            </span>
            <span class="tfo-toplist__value">{{ item.displayValue ?? item.value }}</span>
          </span>
          <span v-if="item.sublabel" class="tfo-toplist__sublabel">{{ item.sublabel }}</span>
          <span class="tfo-toplist__track">
            <span
              class="tfo-toplist__bar"
              :style="{ width: `${item.fill}%`, background: item.barColor }"
            />
          </span>
        </span>
      </button>
    </div>
  </section>
</template>

<style scoped src="@/platform/styles/components/_tfo-top-list-card.scss"></style>
