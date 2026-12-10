<script setup lang="ts">
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";

interface StatPanel {
  title: string;
  value: number;
  icon: string;
  color: "primary" | "info" | "success" | "warning" | "error";
}

defineProps<{ panels: StatPanel[] }>();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      v-for="sp in panels"
      :key="sp.title"
      :label="sp.title"
      :value="sp.value"
      :icon="sp.icon"
      :accent="sp.color"
    />
  </div>
</template>
