<script setup lang="ts">
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';

export interface StatItem {
  icon: string;
  value: number | string;
  label: string;
  color?: string;
}

defineProps<{
  stats: StatItem[];
}>();
</script>

<template>
  <div style="display:flex;align-items:center;gap:48px;padding:16px 24px;background:var(--bg-secondary);border-bottom:1px solid var(--border-subtle)">
    <div
      v-for="(stat, index) in stats"
      :key="index"
      style="display:flex;align-items:center;gap:8px"
    >
      <TfoIcon
        :icon="stat.icon"
        :size="20"
        :style="{ color: stat.color || 'var(--text-muted)' }"
      />
      <span
        style="font-size:1.25rem;font-weight:600"
        :style="{ color: stat.color || 'var(--text-primary)' }"
      >{{ stat.value }}</span>
      <span style="font-size:0.875rem;color:var(--text-muted)">{{ stat.label }}</span>
    </div>
  </div>
</template>
