<script setup lang="ts">
/**
 * Error Tracking — Issues List (Signals → APM → Error Tracking, Phase 1).
 *
 * Thin orchestrator: stat row → filters → issues datatable. All state/fetch lives
 * in useErrorTracking. Selecting an issue routes to the Issue Detail.
 */
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { TfoPageHeader } from "@/platform";
import { ErrorNavTabs, ErrorStatPanels, ErrorCharts, ErrorIssueFilters, ErrorIssuesSection } from "./components";
import { useErrorTracking } from "./useErrorTracking";
import type { ErrorIssue } from "@/api/error-tracking";

const { t } = useI18n();
const router = useRouter();

const {
  loading,
  issues,
  filteredIssues,
  filterState,
  filterLevel,
  filterEnvironment,
  stats,
  stateOptions,
  levelOptions,
  environmentOptions,
  applyFilters,
  resetFilters,
} = useErrorTracking();

function openIssue(issue: ErrorIssue) {
  router.push(`/operations/error-tracking/${encodeURIComponent(issue.id)}`);
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.errorTracking.title')"
      :subtitle="t('monitoring.errorTracking.subtitle')"
      icon="carbon:warning-alt"
    >
      <template #actions>
        <ErrorNavTabs />
      </template>
    </TfoPageHeader>

    <ErrorStatPanels :stats="stats" />

    <ErrorIssueFilters
      v-model:state="filterState"
      v-model:level="filterLevel"
      v-model:environment="filterEnvironment"
      :state-options="stateOptions"
      :level-options="levelOptions"
      :environment-options="environmentOptions"
      :filtered-count="filteredIssues.length"
      :total-count="issues.length"
      @apply="applyFilters"
      @reset="resetFilters"
    />

    <ErrorCharts :issues="filteredIssues" :loading="loading" />

    <ErrorIssuesSection
      :issues="filteredIssues"
      :loading="loading"
      @row-click="openIssue"
    />
  </div>
</template>
