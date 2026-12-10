<script setup lang="ts">
withDefaults(defineProps<{
  size?: 'small' | 'medium' | 'large';
  text?: string;
}>(), {
  size: 'medium',
});
</script>

<template>
  <div style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:24px">
    <div class="tfo-loader" />
    <span
      v-if="text"
      style="font-size:0.875rem;color:var(--text-muted)"
    >{{ text }}</span>
  </div>
</template>
