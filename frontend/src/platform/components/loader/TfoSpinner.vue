<script setup lang="ts">
import { NSpin } from 'naive-ui'

interface Props {
  size?: 'small' | 'medium' | 'large'
  label?: string
}

const props = withDefaults(defineProps<Props>(), {
  size: 'medium',
})
</script>

<template>
  <div style="display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 24px;">
    <NSpin :size="props.size" />
    <span v-if="props.label" :style="{ color: 'var(--tfo-text-secondary)' }">
      {{ props.label }}
    </span>
  </div>
</template>
