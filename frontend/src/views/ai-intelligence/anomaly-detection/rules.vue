<script setup lang="ts">
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import { TfoSectionCard, TfoStatCard, TfoFilterSection, TfoSelect } from "@/platform";
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import { NTabs, NTabPane, type SelectOption } from "naive-ui";
import DetectionRuleFormModal from "./components/DetectionRuleFormModal.vue";
import AnomalyRulesTable from "./components/AnomalyRulesTable.vue";
import AnomalyRulesChart from "./components/AnomalyRulesChart.vue";
import AnomalyTemplatesGrid from "./components/AnomalyTemplatesGrid.vue";
import { useAnomalyRules } from "./useAnomalyRules";
import type {
  DetectionRule,
  DetectionRuleState,
  DetectionMethod,
  SignalType,
} from "@/types/ai-intelligence";

const {
  store,
  rules,
  canWrite,
  canDelete,
  activeTab,
  searchQuery,
  templateSearchQuery,
  selectedCategory,
  modalVisible,
  editingRule,
  ruleTemplates,
  categories,
  statCards,
  filteredTemplates,
  filteredRules,
  paginationConfig,
  templatePagination,
  rulesLoading,
  openCreate,
  openEdit,
  openCreateFromTemplate,
  handleToggle,
  handleRecompute,
  handleDelete,
  handleExportCSV,
  handleExportJSON,
  refreshRules,
} = useAnomalyRules();

const { t } = useI18n();

// ── Filters (TFO Filter Section) — narrow My Rules + the overview chart ────────
const stateFilter = ref<DetectionRuleState[]>([]);
const methodFilter = ref<DetectionMethod[]>([]);
const signalFilter = ref<SignalType[]>([]);

const stateOptions = computed<SelectOption[]>(() =>
  (["initializing", "active", "baseline-stale", "error"] as DetectionRuleState[]).map((s) => ({
    label: t(`aiIntelligence.anomaly.state.${s}`),
    value: s,
  })),
);
const methodOptions = computed<SelectOption[]>(() =>
  (["z-score", "iqr", "isolation-forest", "lstm", "vae", "ensemble"] as DetectionMethod[]).map(
    (m) => ({ label: m, value: m }),
  ),
);
const signalOptions = computed<SelectOption[]>(() =>
  (["metric", "log", "trace"] as SignalType[]).map((s) => ({
    label: t(`aiIntelligence.anomaly.signal.${s}`),
    value: s,
  })),
);

const displayedRules = computed<DetectionRule[]>(() =>
  filteredRules.value.filter(
    (r) =>
      (stateFilter.value.length === 0 || stateFilter.value.includes(r.state)) &&
      (methodFilter.value.length === 0 || methodFilter.value.includes(r.detectionMethod)) &&
      (signalFilter.value.length === 0 || signalFilter.value.includes(r.signalType)),
  ),
);
</script>

<template>
  <div class="page detection-rules-view">
    <TfoPageHeader
      :title="t('aiIntelligence.anomaly.rulesPage.title')"
      :subtitle="t('aiIntelligence.anomaly.rulesPage.subtitle')"
    />

    <div class="grid grid--stats">
      <TfoStatCard v-for="(card, i) in statCards" :key="i" v-bind="card" />
    </div>

    <!-- Filter (TFO Filter Section) -->
    <TfoFilterSection
      :title="t('aiIntelligence.anomaly.filter.title')"
      icon="filter"
    >
      <div class="filter-row">
        <TfoSelect
          v-model:value="stateFilter"
          multiple
          clearable
          :options="stateOptions"
          :placeholder="t('aiIntelligence.anomaly.filter.allStates')"
          class="rules-filter__select"
        />
        <TfoSelect
          v-model:value="methodFilter"
          multiple
          clearable
          :options="methodOptions"
          :placeholder="t('aiIntelligence.anomaly.filter.allMethods')"
          class="rules-filter__select"
        />
        <TfoSelect
          v-model:value="signalFilter"
          multiple
          clearable
          :options="signalOptions"
          :placeholder="t('aiIntelligence.anomaly.filter.allSignals')"
          class="rules-filter__select"
        />
      </div>
    </TfoFilterSection>

    <!-- Graph (TFO BarChart — rules by detection method, active vs inactive) -->
    <TfoSectionCard
      :title="t('aiIntelligence.anomaly.rulesChart.title')"
      icon="carbon:chart-bar"
    >
      <AnomalyRulesChart :rules="displayedRules" :loading="rulesLoading" />
    </TfoSectionCard>

    <TfoCard>
      <n-tabs
        v-model:value="activeTab"
        type="segment"
        justify-content="start"
      >
        <!-- My Rules -->
        <n-tab-pane
          name="my-rules"
          :tab="t('aiIntelligence.anomaly.rulesPage.tabs.myRules', { n: store.rules.length })"
        >
          <TfoSectionCard
            :title="t('aiIntelligence.anomaly.rulesPage.myRulesTitle')"
            icon="carbon:rule"
          >
            <template #actions>
              <TfoBadge variant="info">
                {{ filteredRules.length }}
              </TfoBadge>
            </template>
            <AnomalyRulesTable
              v-model:search="searchQuery"
              :rules="displayedRules"
              :loading="rulesLoading"
              :can-write="canWrite"
              :can-delete="canDelete"
              :page-size="paginationConfig.pageSize"
              @refresh="refreshRules"
              @export-csv="handleExportCSV"
              @export-json="handleExportJSON"
              @create="openCreate"
              @edit="openEdit"
              @recompute="handleRecompute"
              @delete="handleDelete"
              @toggle="handleToggle"
            />
          </TfoSectionCard>
        </n-tab-pane>

        <!-- Rules Templates -->
        <n-tab-pane
          name="templates"
          :tab="t('aiIntelligence.anomaly.rulesPage.tabs.templates', { n: ruleTemplates.length })"
        >
          <TfoSectionCard
            :title="t('aiIntelligence.anomaly.rulesPage.templatesTitle')"
            icon="carbon:template"
          >
            <template #actions>
              <TfoBadge variant="success">
                {{ filteredTemplates.length }}
              </TfoBadge>
            </template>
            <AnomalyTemplatesGrid
              v-model:search="templateSearchQuery"
              :templates="filteredTemplates"
              :categories="categories"
              :selected-category="selectedCategory"
              :can-write="canWrite"
              :page-size="templatePagination.paginationConfig.value.pageSize"
              @update:selected-category="selectedCategory = $event"
              @use-template="openCreateFromTemplate"
            />
          </TfoSectionCard>
        </n-tab-pane>
      </n-tabs>
    </TfoCard>

    <DetectionRuleFormModal
      :visible="modalVisible"
      :rule="editingRule"
      @close="modalVisible = false"
      @saved="store.fetchRules()"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/ai-intelligence/anomaly-detection/rules.scss"></style>
