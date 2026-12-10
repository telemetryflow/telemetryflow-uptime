<script setup lang="ts">
/**
 * ErrorStatPanels — mandatory stat row for the Issues List (4 cards, real data):
 * new issues, escalating, regressed, affected users.
 */
import { useI18n } from "vue-i18n";
import { TfoStatCard } from "@/platform";

defineProps<{
  stats: {
    newIssues: number;
    escalating: number;
    regressed: number;
    affectedUsers: number;
  };
}>();

const { t } = useI18n();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      :label="t('monitoring.errorTracking.stat.newIssues')"
      :value="stats.newIssues"
      icon="carbon:warning-alt"
      accent="primary"
    />
    <TfoStatCard
      :label="t('monitoring.errorTracking.stat.escalating')"
      :value="stats.escalating"
      icon="carbon:chart-line-data"
      accent="error"
      :value-color="stats.escalating > 0 ? '#ef4444' : undefined"
    />
    <TfoStatCard
      :label="t('monitoring.errorTracking.stat.regressed')"
      :value="stats.regressed"
      icon="carbon:undo"
      accent="warning"
      :value-color="stats.regressed > 0 ? '#f59e0b' : undefined"
    />
    <TfoStatCard
      :label="t('monitoring.errorTracking.stat.affectedUsers')"
      :value="stats.affectedUsers"
      icon="carbon:user-multiple"
      accent="info"
    />
  </div>
</template>
