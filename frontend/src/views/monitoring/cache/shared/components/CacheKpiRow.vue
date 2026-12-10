<script setup lang="ts">
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";

interface KpiItem {
  label: string;
  value: string | number;
  icon: string;
  accent?: "primary" | "success" | "warning" | "error" | "info" | "default";
  valueColor?: string;
}

withDefaults(defineProps<{ items: KpiItem[] }>(), { items: () => [] });
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      v-for="item in items"
      :key="item.label"
      :label="item.label"
      :value="item.value"
      :icon="item.icon"
      :accent="item.accent ?? 'default'"
      :value-color="item.valueColor"
      format="none"
    />
  </div>
</template>
