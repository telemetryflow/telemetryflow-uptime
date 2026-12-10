<script setup lang="ts">
// Generic OT breakdown — TfoUsageMeter inside ONE TfoSectionCard. Reused for
// the "By Purdue Level" and "By Protocol" breakdowns on the overview.
import { ref } from 'vue';
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue';
import { TfoUsageMeter, TfoEmptyState } from '@/platform';
import type { UsageItem } from '../useOtOverviewData';

defineProps<{
  title: string;
  subtitle?: string;
  icon: string;
  accent?: 'default' | 'primary' | 'success' | 'warning' | 'error' | 'info';
  items: UsageItem[];
  loading: boolean;
  emptyText: string;
}>();

const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    :title="title"
    :subtitle="subtitle"
    :icon="icon"
    :accent="accent ?? 'primary'"
    v-model:collapsed="collapsed"
  >
    <TfoUsageMeter
      v-if="items.length"
      :items="items"
    />
    <TfoEmptyState
      v-else-if="!loading"
      :icon="icon"
      :title="emptyText"
    />
  </TfoSectionCard>
</template>
