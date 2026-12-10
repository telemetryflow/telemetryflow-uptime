<script setup lang="ts">
/**
 * ReleaseStatPanels — mandatory stat row for the Releases page (4 cards, real
 * rollups from the fetched release set): total releases, new issues, regressed,
 * affected users.
 */
import { useI18n } from "vue-i18n";
import { TfoStatCard } from "@/platform";

defineProps<{
  stats: {
    releases: number;
    newIssues: number;
    regressed: number;
    affectedUsers: number;
  };
}>();

const { t } = useI18n();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      :label="t('monitoring.errorTracking.release.stat.releases')"
      :value="stats.releases"
      icon="carbon:tag"
      accent="primary"
    />
    <TfoStatCard
      :label="t('monitoring.errorTracking.release.stat.newIssues')"
      :value="stats.newIssues"
      icon="carbon:warning-alt"
      accent="error"
      :value-color="stats.newIssues > 0 ? '#ef4444' : undefined"
    />
    <TfoStatCard
      :label="t('monitoring.errorTracking.release.stat.regressed')"
      :value="stats.regressed"
      icon="carbon:undo"
      accent="warning"
      :value-color="stats.regressed > 0 ? '#f59e0b' : undefined"
    />
    <TfoStatCard
      :label="t('monitoring.errorTracking.release.stat.affectedUsers')"
      :value="stats.affectedUsers"
      icon="carbon:user-multiple"
      accent="info"
    />
  </div>
</template>
