<script setup lang="ts">
// TfoKeyValueGrid — responsive key/value metadata grid for detail panels.
// Labels render as muted small caps; values render strong. Optional icon
// and badge per item.
import { computed } from 'vue'

export interface KeyValueItem {
  label: string
  value: string | number
  icon?: string
  /** Renders the value inside a tinted pill of this color. */
  badge?: string
  /** Monospace value (IDs, IPs, versions). */
  mono?: boolean
}

interface Props {
  items: KeyValueItem[]
  /** Column count at desktop width (2-4). Collapses responsively. */
  columns?: 2 | 3 | 4
}

const props = withDefaults(defineProps<Props>(), { columns: 3 })

const gridClass = computed(() => `is-cols-${props.columns}`)
</script>

<template>
  <dl class="tfo-kv-grid" :class="gridClass">
    <div v-for="item in items" :key="item.label" class="tfo-kv-grid__item">
      <dt class="tfo-kv-grid__label">
        <TfoIcon v-if="item.icon" :icon="item.icon" :size="12" />
        <span>{{ item.label }}</span>
      </dt>
      <dd class="tfo-kv-grid__value" :class="{ 'is-mono': item.mono }">
        <span
          v-if="item.badge"
          class="tfo-kv-grid__badge"
          :style="{
            color: item.badge,
            background: `color-mix(in srgb, ${item.badge} 14%, transparent)`,
          }"
        >{{ item.value }}</span>
        <template v-else>{{ item.value }}</template>
      </dd>
    </div>
  </dl>
</template>

<style scoped src="@/platform/styles/components/_tfo-key-value-grid.scss"></style>
