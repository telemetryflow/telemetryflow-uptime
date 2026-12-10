<script setup lang="ts">
// Alert Rule Templates — thin orchestrator. State/logic in useRuleTemplatesData;
// sections are self-contained components. Separate page from My Rules (rules.vue).
import { useI18n } from "vue-i18n";
import { useAlertFamilyTabs } from "@/composables/useAlertFamilyTabs";
import { useRouter } from "vue-router";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import { TfoShortcutTabs } from "@/platform";
import type { ShortcutTab } from "@/platform";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import {
  RuleTemplatesFilterBar,
  RuleTemplatesListSection,
  AlertRuleFormModal,
} from "./components";
import { useRuleTemplatesData } from "./useRuleTemplatesData";

const { t } = useI18n();
const router = useRouter();
const r = useRuleTemplatesData();

// Filter toolbar actions (Infra VM standard). The template catalog is static and
// filtered reactively, so Apply re-affirms the current selection (no-op) and
// Refresh reloads the full catalog by clearing transient filters.
function handleApply() {
  /* filters apply reactively — nothing to re-run */
}
function handleRefresh() {
  r.resetFilters();
}

// Shared shortcut rail — jump between all Alerts-family surfaces
const alertShortcutTabs = useAlertFamilyTabs();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('alerts.ruleTemplates.title')"
      icon="template"
      :subtitle="t('alerts.ruleTemplates.subtitle')"
    >
      <template #prepend>
        <TfoButton
          variant="ghost"
          size="sm"
          icon-only
          :aria-label="t('common.back')"
          :title="t('common.back')"
          @click="router.push('/operations/alerts')"
        >
          <TfoIcon icon="carbon:arrow-left" :size="14" />
        </TfoButton>
      </template>
      <template #actions>
        <TfoButton
          variant="ghost"
          size="sm"
          @click="router.push('/operations/alerts/rules')"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:rule" :size="14" />
          </template>
          {{ t('alerts.ruleTemplates.actions.myRules') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <TfoShortcutTabs :tabs="alertShortcutTabs" />

    <!-- Stat panels (mandatory, first) -->
    <div class="grid grid--stats">
      <TfoStatCard
        icon="template"
        accent="primary"
        value-color="#6366f1"
        :label="t('alerts.ruleTemplates.stat.total')"
        :value="r.stats.value.total"
      />
      <TfoStatCard
        icon="categories"
        accent="info"
        value-color="#06b6d4"
        :label="t('alerts.ruleTemplates.stat.categories')"
        :value="r.stats.value.categories"
      />
      <TfoStatCard
        icon="warning-alt"
        accent="error"
        value-color="#ef4444"
        :label="t('alerts.ruleTemplates.stat.critical')"
        :value="r.stats.value.critical"
      />
      <TfoStatCard
        icon="warning"
        accent="warning"
        value-color="#f59e0b"
        :label="t('alerts.ruleTemplates.stat.warning')"
        :value="r.stats.value.warning"
      />
    </div>

    <RuleTemplatesFilterBar
      v-model:search="r.searchQuery.value"
      v-model:category="r.categoryFilter.value"
      v-model:severity="r.severityFilter.value"
      v-model:source="r.sourceFilter.value"
      :category-options="r.categoryOptions.value"
      :severity-options="r.severityOptions"
      :source-options="r.sourceOptions.value"
      :filtered-count="r.filteredTemplates.value.length"
      :total-count="r.stats.value.total"
      @apply="handleApply"
      @refresh="handleRefresh"
    />

    <RuleTemplatesListSection
      :templates="r.filteredTemplates.value"
      @use="r.openFromTemplate"
      @view="r.openFromTemplate"
    />

    <AlertRuleFormModal
      v-model:show="r.showModal.value"
      :rule="r.templateRule.value"
      @save="r.saveFromTemplate"
    />
  </div>
</template>
