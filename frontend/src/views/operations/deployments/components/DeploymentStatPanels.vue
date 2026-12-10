<script setup lang="ts">
/**
 * DeploymentStatPanels — mandatory stat row for the Deployments list
 * (4 cards, real data): total deploys, success rate, failed, in-progress.
 */
import { useI18n } from "vue-i18n";
import { TfoStatCard } from "@/platform";

defineProps<{
  stats: {
    total: number;
    successRate: number;
    failed: number;
    running: number;
  };
}>();

const { t } = useI18n();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      :label="t('operations.deployments.stat.total')"
      :value="stats.total"
      icon="carbon:rocket"
      accent="primary"
    />
    <TfoStatCard
      :label="t('operations.deployments.stat.successRate')"
      :value="`${stats.successRate}%`"
      icon="carbon:checkmark-outline"
      accent="success"
      :value-color="stats.successRate >= 90 ? '#22c55e' : stats.successRate >= 70 ? '#f59e0b' : '#ef4444'"
    />
    <TfoStatCard
      :label="t('operations.deployments.stat.failed')"
      :value="stats.failed"
      icon="carbon:close-outline"
      accent="error"
      :value-color="stats.failed > 0 ? '#ef4444' : undefined"
    />
    <TfoStatCard
      :label="t('operations.deployments.stat.running')"
      :value="stats.running"
      icon="carbon:in-progress"
      accent="info"
    />
  </div>
</template>
