<script setup lang="ts">
// KPI stat card row for the Network Overview page.
import { TfoStatCard } from "@/platform";
import type { OverviewKpi } from "../useNetworkOverviewData";

interface Props {
  kpis: OverviewKpi[];
}
defineProps<Props>();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard v-for="kpi in kpis" :key="kpi.label" v-bind="kpi" />
  </div>
</template>
