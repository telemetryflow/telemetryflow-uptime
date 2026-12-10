<script setup lang="ts">
// TfoLabels — displays key/value label pairs in a structured table style.
// Used in detail drawers for Kubernetes labels, agent metadata, etc.
import { computed } from 'vue'

type LabelMap = Record<string, string | number | boolean | null | undefined>

interface Props {
  labels: LabelMap
  title?: string
  emptyText?: string
  copyable?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  title: 'Labels',
  emptyText: 'No labels',
  copyable: true,
})

const entries = computed(() =>
  Object.entries(props.labels).filter(([k]) => k !== undefined),
)

function formatKey(key: string): { prefix: string; name: string } {
  const slash = key.lastIndexOf('/')
  if (slash !== -1) {
    return { prefix: key.slice(0, slash + 1), name: key.slice(slash + 1) }
  }
  return { prefix: '', name: key }
}

function formatValue(v: string | number | boolean | null | undefined): string {
  if (v === null || v === undefined) return '—'
  return String(v)
}

async function copyLabel(key: string, value: string) {
  try {
    await navigator.clipboard.writeText(`${key}=${value}`)
  } catch {}
}
</script>

<template>
  <div class="tfo-labels">
    <div class="tfo-labels__head">
      <TfoIcon icon="carbon:tag" :size="14" class="tfo-labels__icon" />
      <span class="tfo-labels__title">{{ title }}</span>
      <n-tag v-if="entries.length" size="tiny" :bordered="false">{{ entries.length }}</n-tag>
    </div>

    <div v-if="entries.length > 0" class="tfo-labels__table">
      <div
        v-for="[key, val] in entries"
        :key="key"
        class="tfo-labels__row"
        :title="copyable ? `Click to copy ${key}=${formatValue(val)}` : undefined"
        :class="{ 'is-copyable': copyable }"
        @click="copyable ? copyLabel(key, formatValue(val)) : undefined"
      >
        <span class="tfo-labels__key">
          <span v-if="formatKey(key).prefix" class="tfo-labels__key-prefix">{{ formatKey(key).prefix }}</span>
          <span class="tfo-labels__key-name">{{ formatKey(key).name }}</span>
        </span>
        <span class="tfo-labels__val">{{ formatValue(val) }}</span>
      </div>
    </div>

    <div v-else class="tfo-labels__empty">
      <TfoIcon icon="carbon:tag" :size="18" />
      <span>{{ emptyText }}</span>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/platform/components/detail/TfoLabels.scss"></style>
