<script setup lang="ts">
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import { TfoFilterSection, TfoSelect } from "@/platform";
import { NButton } from "naive-ui";
import TfoInput from "@/platform/components/inputs/TfoInput.vue";
import { brandDefaults } from "@/config";
import {
  AgentDetailsPanel,
  AgentGraphs,
  AgentHostMapSection,
  AgentTopConsumers,
} from "./agent-components";
import { useAgentData } from "./useAgentData";
import { useAgentColumns } from "./useAgentColumns";

const { t } = useI18n();

// All state, filters, auto-refresh lifecycle, detail panel, and navigation.
const {
  agentStore,
  statCardsRow1,
  statCardsRow2,
  searchQuery,
  selectedProvider,
  providerOptions,
  selectedRegion,
  regionOptions,
  selectedStatus,
  statusOptions,
  selectedOS,
  osOptions,
  selectedTag,
  tagOptions,
  selectedInstanceType,
  instanceTypeOptions,
  selectedRole,
  roleOptions,
  appliedFilterLabels,
  filterBadgeVariants,
  applyFilters,
  resetFilters,
  filteredAgents,
  selectedAgent,
  showDetailPanel,
  viewAgentDetail,
  handleViewLogs,
  handleRowClick,
} = useAgentData();

// Datatable columns (AGT30001) — open the detail panel on the row view action.
const columns = useAgentColumns(t, viewAgentDetail);

// Clicking an agent hexagon on the Agent Map opens the same detail panel the
// table rows use.
function onAgentMapClick(id: string) {
  const agent = filteredAgents.value.find((a) => a.id === id);
  if (agent) viewAgentDetail(agent);
}
</script>

<template>
  <div class="page">
    <!-- Header -->
    <TfoPageHeader
      :title="t('monitoring.agent.title')"
      :subtitle="t('monitoring.agent.subtitle', { company: brandDefaults.companyName })"
    />

    <!-- Stats Cards Section -->
    <div class="grid grid--stats">
      <TfoStatCard
        v-for="card in statCardsRow1"
        :key="card.title"
        v-bind="card"
      />
      <TfoStatCard
        v-for="card in statCardsRow2"
        :key="card.title"
        v-bind="card"
      />
    </div>

    <!-- Filter Section -->
    <TfoFilterSection :title="t('monitoring.agent.filter')" icon="filter" collapsible>
      <template #actions>
        <TfoBadge
          :variant="agentStore.filteredAgentCount > 0 ? 'success' : 'error'"
        >
          <span class="badge-number">{{ agentStore.filteredAgentCount }}</span>
          / {{ agentStore.agentCount }}
        </TfoBadge>
        <div class="filter-buttons">
          <NButton type="primary" size="small" @click="applyFilters">
            <template #icon><TfoIcon icon="carbon:checkmark" /></template>
            {{ t('common.apply') }}
          </NButton>
          <NButton ghost size="small" class="filter-btn-ghost" @click="resetFilters">
            <template #icon><TfoIcon icon="carbon:restart" /></template>
            {{ t('common.refresh') }}
          </NButton>
        </div>
      </template>
      <div
        v-if="appliedFilterLabels.length > 0"
        class="current-filter-status"
      >
        <span class="filter-status-label">{{ t('monitoring.agent.showing') }}</span>
        <TfoBadge
          v-for="(label, idx) in appliedFilterLabels"
          :key="idx"
          :variant="filterBadgeVariants[idx % filterBadgeVariants.length]"
        >
          {{ label }}
        </TfoBadge>
      </div>
      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label"
            ><TfoIcon icon="carbon:search" /> {{ t('common.search') }}</label
          >
          <TfoInput
            v-model="searchQuery"
            :placeholder="t('monitoring.agent.searchByNameOrHost')"
            icon="carbon:search"
            class="filter-select"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label"
            ><TfoIcon icon="carbon:cloud" /> {{ t('monitoring.agent.labelProvider') }}</label
          >
          <TfoSelect
            v-model:value="selectedProvider"
            :options="providerOptions"
            :placeholder="t('monitoring.agent.allProviders')"
            size="small"
            class="filter-select"
            clearable
            multiple
            filterable
            max-tag-count="responsive"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label"
            ><TfoIcon icon="carbon:location" /> {{ t('monitoring.agent.labelRegion') }}</label
          >
          <TfoSelect
            v-model:value="selectedRegion"
            :options="regionOptions"
            :placeholder="t('monitoring.agent.allRegions')"
            size="small"
            class="filter-select"
            clearable
            multiple
            filterable
            max-tag-count="responsive"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label"
            ><TfoIcon icon="carbon:status-change" /> {{ t('monitoring.agent.labelStatus') }}</label
          >
          <TfoSelect
            v-model:value="selectedStatus"
            :options="statusOptions"
            :placeholder="t('monitoring.agent.allStatuses')"
            size="small"
            class="filter-select"
            clearable
            multiple
            filterable
            max-tag-count="responsive"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label"
            ><TfoIcon icon="carbon:globe" /> {{ t('monitoring.agent.labelEnvironment') }}</label
          >
          <TfoSelect
            v-model:value="selectedOS"
            :options="osOptions"
            :placeholder="t('monitoring.agent.allOs')"
            size="small"
            class="filter-select"
            clearable
            multiple
            filterable
            max-tag-count="responsive"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label"
            ><TfoIcon icon="carbon:chip" /> {{ t('monitoring.agent.labelVmType') }}</label
          >
          <TfoSelect
            v-model:value="selectedInstanceType"
            :options="instanceTypeOptions"
            :placeholder="t('monitoring.agent.allTypes')"
            size="small"
            class="filter-select"
            clearable
            multiple
            filterable
            max-tag-count="responsive"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label"
            ><TfoIcon icon="carbon:license" /> {{ t('monitoring.agent.labelRole') }}</label
          >
          <TfoSelect
            v-model:value="selectedRole"
            :options="roleOptions"
            :placeholder="t('monitoring.agent.allRoles')"
            size="small"
            class="filter-select"
            clearable
            multiple
            filterable
            max-tag-count="responsive"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:tag" /> {{ t('monitoring.agent.labelTags') }}</label>
          <TfoSelect
            v-model:value="selectedTag"
            :options="tagOptions"
            :placeholder="t('monitoring.agent.allTags')"
            size="small"
            class="filter-select"
            clearable
            multiple
            filterable
            max-tag-count="responsive"
          />
        </div>
      </div>
    </TfoFilterSection>

    <!-- Regions + Agent Map (honeycomb by CPU/Memory/Disk), after the filter -->
    <AgentHostMapSection @agent-click="onAgentMapClick" />

    <!-- Top 10 Resource Consumers -->
    <AgentTopConsumers />

    <!-- Resource Metric Graphs — always shows all agents, unaffected by detail panel -->
    <AgentGraphs />

    <!-- Agents Table Section — datatableId: AGT30001 -->
    <div class="tfo-card agent-list-card">
      <TfoDataTable
        :title="t('monitoring.agent.agentList')"
        icon="carbon:list"
        :columns="columns"
        :data="filteredAgents"
        :loading="agentStore.loading"
        :scroll-x="1630"
        size="small"
        searchable
        :search-placeholder="t('monitoring.agent.searchAgents')"
        :search-columns="['name', 'status', 'os', 'tags']"
        exportable
        export-filename="agent-monitoring"
        show-count
        :count-label="t('monitoring.agent.countAgents')"
        clickable
        @row-click="handleRowClick"
      />
    </div>

    <!-- Agent Detail Panel -->
    <AgentDetailsPanel
      v-model:show="showDetailPanel"
      :agent="selectedAgent"
      @view-logs="handleViewLogs"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/agent/index.scss"></style>
