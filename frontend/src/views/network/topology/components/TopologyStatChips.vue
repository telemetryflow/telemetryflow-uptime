<script setup lang="ts">
// Stat panel row for the Topology hub (standard page-size cards).
import { TfoStatCard } from "@/platform";

interface StatChip {
  label: string;
  value: number;
  icon: string;
  accent: "default" | "primary" | "success" | "warning" | "error" | "info";
}

interface Props {
  chips: StatChip[];
}
defineProps<Props>();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard v-for="chip in chips" :key="chip.label" v-bind="chip" format="number" />
  </div>
</template>
