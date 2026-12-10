<script setup lang="ts">
// TfoEmptyState — placeholder for empty data states.
interface Props {
  title?: string
  body?: string
  icon?: string
}
withDefaults(defineProps<Props>(), {
  title: 'Nothing here yet',
  body: '',
  icon: 'carbon:data-error',
})
</script>

<template>
  <div class="tfo-empty">
    <TfoIcon :icon="icon" :size="36" />
    <div>
      <div class="title">{{ title }}</div>
      <div v-if="body" class="text-muted" style="font-size: 0.84rem; margin-top: 4px">
        {{ body }}
      </div>
    </div>
    <slot name="actions" />
  </div>
</template>
