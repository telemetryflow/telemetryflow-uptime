<script setup lang="ts">
// CostKpiPanels — the KPI row for the Cloud Cost overview. Pure presentational:
// receives fully-mapped KPI configs and renders them via TfoStatCard.
import { TfoStatCard } from "@/platform";
import type { CostKpi } from "../useCloudCostData";

defineProps<{ kpis: CostKpi[] }>();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      v-for="(kpi, i) in kpis"
      :key="i"
      :label="kpi.label"
      :value="kpi.value"
      :icon="kpi.icon"
      :accent="kpi.accent"
      :value-color="kpi.valueColor"
      :delta="kpi.delta"
      :delta-label="kpi.deltaLabel"
    />
  </div>
</template>
