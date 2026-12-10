<script setup lang="ts">
/**
 * Deployments — list (Operations → Deployments, Phase 1).
 *
 * Thin orchestrator: stat row → filters → deployments datatable. All state/fetch
 * lives in useDeploymentsData. Selecting a row routes to the Deployment Detail.
 */
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { TfoPageHeader } from "@/platform";
import {
  DeploymentStatPanels,
  DeploymentCharts,
  DeploymentFilters,
  DeploymentsSection,
} from "./components";
import { useDeploymentsData } from "./useDeploymentsData";
import type { Deployment } from "@/api/deployment-tracking";

const { t } = useI18n();
const router = useRouter();

const {
  loading,
  deployments,
  filteredDeployments,
  filterService,
  filterEnvironment,
  filterStatus,
  filterProvider,
  stats,
  serviceOptions,
  environmentOptions,
  statusOptions,
  providerOptions,
  applyFilters,
  resetFilters,
} = useDeploymentsData();

function openDeployment(deployment: Deployment) {
  router.push(`/operations/deployments/${encodeURIComponent(deployment.id)}`);
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('operations.deployments.title')"
      :subtitle="t('operations.deployments.subtitle')"
      icon="carbon:rocket"
    />

    <DeploymentStatPanels :stats="stats" />

    <DeploymentFilters
      v-model:service="filterService"
      v-model:environment="filterEnvironment"
      v-model:status="filterStatus"
      v-model:provider="filterProvider"
      :service-options="serviceOptions"
      :environment-options="environmentOptions"
      :status-options="statusOptions"
      :provider-options="providerOptions"
      :filtered-count="filteredDeployments.length"
      :total-count="deployments.length"
      @apply="applyFilters"
      @reset="resetFilters"
    />

    <DeploymentCharts :deployments="filteredDeployments" :loading="loading" />

    <DeploymentsSection
      :deployments="filteredDeployments"
      :loading="loading"
      @row-click="openDeployment"
    />
  </div>
</template>
