<script setup lang="ts">
// Agent Registry — registered AI agents/apps. Thin orchestrator: all state
// lives in useAiObsAgentsData; each section is a self-contained component. Stat
// row is first, then filter, then the datatable, then a detail drawer.
import { useI18n } from "vue-i18n";
import { TfoPageHeader } from "@/platform";
import {
  AgentsStatRow,
  AgentsFilter,
  AgentsDistributionChart,
  AgentsTable,
  AgentDetailPanel,
} from "./components";
import { useAiObsAgentsData } from "./useAiObsAgentsData";
import type { RegisteredAgent } from "@/api/ai-obs-monitors";

const { t } = useI18n();

const {
  loading,
  filteredAgents,
  selectedAgent,
  stats,
  draftFilter,
  updateFilter,
  applyFilters,
  resetFilters,
  openAgent,
  closeAgent,
  refresh,
} = useAiObsAgentsData();

async function onDeactivate(agent: RegisteredAgent) {
  const { aiObsMonitorsApi } = await import("@/api/ai-obs-monitors");
  await aiObsMonitorsApi.deactivateAgent(agent.id);
  closeAgent();
  await refresh();
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('aiObsAgents.title')"
      :subtitle="t('aiObsAgents.subtitle')"
      icon="carbon:bot"
    />

    <AgentsStatRow
      :total="stats.total"
      :active="stats.active"
      :inactive="stats.inactive"
      :first-party="stats.firstParty"
    />

    <AgentsFilter
      :filter-state="draftFilter"
      @update:filter="updateFilter"
      @apply="applyFilters"
      @refresh="resetFilters"
    />

    <AgentsDistributionChart :rows="filteredAgents" :loading="loading" />

    <AgentsTable :rows="filteredAgents" :loading="loading" @view="openAgent" />

    <AgentDetailPanel
      :agent="selectedAgent"
      @close="closeAgent"
      @deactivate="onDeactivate"
    />
  </div>
</template>
