<script setup lang="ts">
// Cost Budgets — thin orchestrator over useCostBudgetsData.
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoPageHeader,
  TfoSeverityBanner,
  TfoTopListCard,
  TfoStatCard,
  TfoFilterSection,
  TfoSelect,
  TfoSectionCard,
} from "@/platform";
import type { SelectOption } from "naive-ui";
import { CostBudgetsSection, CostBudgetsBarChart } from "./components";
import { useCostBudgetsData } from "./useCostBudgetsData";

const { t } = useI18n();
const chartCollapsed = ref(false);

const {
  loading,
  canWrite,
  budgets,
  showModal,
  editingId,
  formModel,
  exceededCount,
  statCards,
  utilizationItems,
  openCreate,
  openEdit,
  save,
  remove,
} = useCostBudgetsData();

// ── Filters (TFO Filter Section) ──
const statusFilter = ref<string[]>([]);
const periodFilter = ref<string[]>([]);

const statusOptions = computed<SelectOption[]>(() =>
  (["ok", "warning", "critical"] as const).map((s) => ({
    label: t(`aiIntelligence.cost.budgets.status.${s}`),
    value: s,
  })),
);
const periodOptions = computed<SelectOption[]>(() =>
  (["daily", "weekly", "monthly", "quarterly", "annual"] as const).map((p) => ({
    label: t(`aiIntelligence.cost.budgets.period.${p}`),
    value: p,
  })),
);

const filteredBudgets = computed(() =>
  budgets.value.filter(
    (b) =>
      (statusFilter.value.length === 0 || statusFilter.value.includes(b.status)) &&
      (periodFilter.value.length === 0 || periodFilter.value.includes(b.period)),
  ),
);
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('aiIntelligence.cost.budgets.title')"
      :subtitle="t('aiIntelligence.cost.budgets.subtitle')"
      icon="carbon:chart-bar"
    />

    <!-- 1. Card Stat Panel -->
    <div class="grid grid--stats">
      <TfoStatCard v-for="(card, i) in statCards" :key="i" v-bind="card" />
    </div>

    <TfoSeverityBanner
      v-if="exceededCount > 0"
      severity="critical"
      :title="t('aiIntelligence.cost.banner.budgetsExceededTitle')"
      :description="t('aiIntelligence.cost.banner.budgetsExceededDesc')"
      :count="exceededCount"
    />

    <!-- 2. Filter Component -->
    <TfoFilterSection :title="t('aiIntelligence.cost.filter.title')" icon="filter">
      <div class="filter-row">
        <TfoSelect
          v-model:value="statusFilter"
          multiple
          clearable
          :options="statusOptions"
          :placeholder="t('aiIntelligence.cost.budgets.filter.allStatuses')"
        />
        <TfoSelect
          v-model:value="periodFilter"
          multiple
          clearable
          :options="periodOptions"
          :placeholder="t('aiIntelligence.cost.budgets.filter.allPeriods')"
        />
      </div>
    </TfoFilterSection>

    <!-- 3. Graph (BarChart — budget vs actual) -->
    <TfoSectionCard
      :title="t('aiIntelligence.cost.budgets.chart.sectionTitle')"
      icon="carbon:chart-bar"
      v-model:collapsed="chartCollapsed"
    >
      <CostBudgetsBarChart :budgets="filteredBudgets" :loading="loading" />
    </TfoSectionCard>

    <TfoTopListCard
      :title="t('aiIntelligence.cost.budgets.utilization')"
      icon="carbon:meter"
      :items="utilizationItems"
      :loading="loading"
      :empty-text="t('aiIntelligence.cost.budgets.noBudgetsDefined')"
    />

    <!-- 4. DataTable + form -->
    <CostBudgetsSection
      :budgets="filteredBudgets"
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
    />
  </div>
</template>
