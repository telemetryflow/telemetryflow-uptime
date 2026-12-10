<script setup lang="ts">
// Cloud Accounts — thin orchestrator over useCostAccountsData + CostAccountsSection.
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoPageHeader, TfoStatCard, TfoFilterSection, TfoSelect, TfoSectionCard } from "@/platform";
import { CostAccountsSection, CostAccountsSpendChart } from "./components";
import { useCostAccountsData } from "./useCostAccountsData";

const { t } = useI18n();
const chartCollapsed = ref(false);

const {
  loading,
  canWrite,
  filteredAccounts,
  providerFilter,
  statusFilter,
  providerFilterOptions,
  statusFilterOptions,
  statCards,
  showModal,
  editingId,
  formModel,
  openCreate,
  openEdit,
  save,
  remove,
  testConnection,
  sync,
} = useCostAccountsData();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('aiIntelligence.cost.accounts.title')"
      :subtitle="t('aiIntelligence.cost.accounts.subtitle')"
      icon="carbon:cloud"
    />

    <!-- 1. Card Stat Panel -->
    <div class="grid grid--stats">
      <TfoStatCard v-for="(card, i) in statCards" :key="i" v-bind="card" />
    </div>

    <!-- 2. Filter Component -->
    <TfoFilterSection :title="t('aiIntelligence.cost.filter.title')" icon="filter">
      <div class="filter-row">
        <TfoSelect
          v-model:value="providerFilter"
          multiple
          clearable
          :options="providerFilterOptions"
          :placeholder="t('aiIntelligence.cost.accounts.filter.allProviders')"
        />
        <TfoSelect
          v-model:value="statusFilter"
          multiple
          clearable
          :options="statusFilterOptions"
          :placeholder="t('aiIntelligence.cost.accounts.filter.allStatuses')"
        />
      </div>
    </TfoFilterSection>

    <!-- 3. Graph (BarChart — spend by provider) -->
    <TfoSectionCard
      :title="t('aiIntelligence.cost.accounts.chart.sectionTitle')"
      icon="carbon:chart-bar"
      v-model:collapsed="chartCollapsed"
    >
      <CostAccountsSpendChart :accounts="filteredAccounts" :loading="loading" />
    </TfoSectionCard>

    <!-- 4. DataTable + form -->
    <CostAccountsSection
      :accounts="filteredAccounts"
      :loading="loading"
      :can-write="canWrite"
      :show-modal="showModal"
      :editing-id="editingId"
      :form-model="formModel"
      @update:show-modal="showModal = $event"
      @create="openCreate"
      @edit="openEdit"
      @save="save"
      @remove="remove"
      @test="testConnection"
      @sync="sync"
    />
  </div>
</template>
