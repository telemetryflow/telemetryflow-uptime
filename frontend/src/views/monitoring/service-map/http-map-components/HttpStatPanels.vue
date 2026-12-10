<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoStatCard } from "@/platform";

/**
 * HTTP Service Map — stat card row (mandatory, first block).
 * 4 real derived HTTP KPIs.
 */
const props = defineProps<{
  servicesCount: number;
  dependenciesCount: number;
  avgErrorRate: number;
  avgP99: number;
}>();

const { t } = useI18n();

const errorColor = computed(() =>
  props.avgErrorRate > 5 ? "#ef4444" : props.avgErrorRate > 1 ? "#f59e0b" : "#10b981",
);
const p99Color = computed(() =>
  props.avgP99 > 500 ? "#ef4444" : props.avgP99 > 200 ? "#f59e0b" : "#10b981",
);
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      :title="t('monitoring.serviceMap.http.stat.services')"
      :value="props.servicesCount"
      icon="carbon:api"
      accent="primary"
    />
    <TfoStatCard
      :title="t('monitoring.serviceMap.http.stat.dependencies')"
      :value="props.dependenciesCount"
      icon="carbon:flow-connection"
      accent="info"
    />
    <TfoStatCard
      :title="t('monitoring.serviceMap.http.stat.avgErrorRate')"
      :value="`${props.avgErrorRate}%`"
      icon="carbon:warning-alt"
      :value-color="errorColor"
    />
    <TfoStatCard
      :title="t('monitoring.serviceMap.http.stat.avgP99')"
      :value="`${props.avgP99} ms`"
      icon="carbon:time"
      :value-color="p99Color"
    />
  </div>
</template>
