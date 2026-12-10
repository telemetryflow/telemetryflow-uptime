<script setup lang="ts">
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';

withDefaults(defineProps<{
  icon?: string;
  title?: string;
  description?: string;
}>(), {
  icon: 'carbon:data-base',
  title: 'No data',
  description: 'There is no data to display',
});
</script>

<template>
  <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;padding:48px 24px;text-align:center">
    <div style="color:var(--text-muted);margin-bottom:16px;opacity:0.5">
      <TfoIcon
        :icon="icon"
        :size="48"
      />
    </div>
    <h3 style="font-size:1rem;font-weight:500;color:var(--text-primary);margin:0 0 8px 0">
      {{ title }}
    </h3>
    <p style="font-size:0.875rem;color:var(--text-muted);margin:0;max-width:300px">
      {{ description }}
    </p>
    <div
      v-if="$slots.default"
      style="margin-top:16px"
    >
      <slot />
    </div>
  </div>
</template>
