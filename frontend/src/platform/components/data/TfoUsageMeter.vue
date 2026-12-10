<script setup lang="ts">
/**
 * TfoUsageMeter — standard TFO usage/breakdown meter list.
 *
 * Renders a vertical list of "level" rows, each with a colorful icon tile,
 * a name + type caption, right-aligned value + percentage, and a colored
 * progress bar. Use for per-level usage breakdowns, quota/consumption lists,
 * distribution meters, etc. — instead of hand-rolled icon + <NProgress> rows.
 *
 * @example
 * <TfoUsageMeter :items="[
 *   { icon: 'carbon:location', color: '#ef4444', name: 'Asia Pacific', type: 'Region', value: 120, percentage: 100 },
 * ]" />
 */
import { NProgress } from 'naive-ui'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'

export interface UsageMeterItem {
  /** Leading svg icon (carbon:* name). */
  icon: string
  /** Icon + progress color (hex). Drives the tinted icon tile and the bar. */
  color?: string
  /** Primary label. */
  name: string
  /** Secondary caption under the name (e.g. "Region Level"). */
  type?: string
  /** Right-aligned value (already formatted). */
  value?: string | number
  /** Progress percentage 0–100. */
  percentage: number
}

interface Props {
  items: UsageMeterItem[]
}

withDefaults(defineProps<Props>(), {})

const DEFAULT_COLOR = '#3b82f6'
</script>

<template>
  <div class="tfo-usage-meter">
    <div
      v-for="(item, i) in items"
      :key="item.name + i"
      class="tfo-usage-meter__row"
    >
      <div class="tfo-usage-meter__header">
        <div
          class="tfo-usage-meter__icon"
          :style="{
            color: item.color || DEFAULT_COLOR,
            background: `color-mix(in srgb, ${item.color || DEFAULT_COLOR} 12%, transparent)`,
          }"
        >
          <TfoIcon :icon="item.icon" :size="18" />
        </div>
        <div class="tfo-usage-meter__info">
          <div class="tfo-usage-meter__name">{{ item.name }}</div>
          <div v-if="item.type" class="tfo-usage-meter__type">{{ item.type }}</div>
        </div>
        <div class="tfo-usage-meter__stats">
          <div v-if="item.value !== undefined" class="tfo-usage-meter__value">{{ item.value }}</div>
          <div class="tfo-usage-meter__percentage">{{ item.percentage }}%</div>
        </div>
      </div>
      <NProgress
        type="line"
        :percentage="item.percentage"
        :show-indicator="false"
        :height="6"
        :border-radius="3"
        :color="item.color || DEFAULT_COLOR"
      />
    </div>
  </div>
</template>

<style scoped src="@/platform/styles/components/_tfo-usage-meter.scss"></style>
