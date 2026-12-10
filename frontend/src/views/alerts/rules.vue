<script setup lang="ts">
// Alert Rules — thin orchestrator. State/logic in useAlertRulesData; sections
// are self-contained components.
import { useI18n } from "vue-i18n";
import { useAlertFamilyTabs } from "@/composables/useAlertFamilyTabs";
import { useRouter } from "vue-router";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import { TfoShortcutTabs } from "@/platform";
import type { ShortcutTab } from "@/platform";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import { RulesFilterBar, RulesListSection, AlertRuleFormModal } from "./components";
import { useAlertRulesData } from "./useAlertRulesData";
import { useAlertsStore } from "@/store";

const { t } = useI18n();
const router = useRouter();
const r = useAlertRulesData();
const alertsStore = useAlertsStore();

function goBack() {
  router.push("/operations/alerts");
}

// Filter toolbar actions (Infra VM standard). Filters apply reactively, so
// Apply simply re-affirms the current selection; Refresh reloads rules.
function handleRefresh() {
  alertsStore.fetchRules();
}

// Shared shortcut rail — jump between all Alerts-family surfaces
const alertShortcutTabs = useAlertFamilyTabs();
</script>

<template>
  <div class="page">
    <TfoPageHeader :title="t('alerts.rules.title')" icon="rule" :subtitle="t('alerts.rules.subtitle')">
      <template #prepend>
        <TfoButton
          variant="ghost"
          size="sm"
          icon-only
          :aria-label="t('common.back')"
          :title="t('common.back')"
          @click="goBack"
        >
          <TfoIcon icon="carbon:arrow-left" :size="14" />
        </TfoButton>
      </template>
      <template #actions>
        <TfoButton
          variant="ghost"
          size="sm"
          @click="router.push('/operations/alerts/rule-templates')"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:template" :size="14" />
          </template>
          {{ t('alerts.rules.actions.ruleTemplates') }}
        </TfoButton>
        <TfoButton
          variant="primary"
          size="sm"
          @click="r.openCreate"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:add" :size="14" />
          </template>
          {{ t('alerts.rules.actions.newRule') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <TfoShortcutTabs :tabs="alertShortcutTabs" />

    <!-- Stat panel row (mandatory, before filters) -->
    <div class="grid grid--stats">
      <TfoStatCard
        icon="rule"
        accent="primary"
        value-color="#6366f1"
        :label="t('alerts.rulesTable.stats.total')"
        :value="r.stats.value.total"
      />
      <TfoStatCard
        icon="checkmark-filled"
        accent="success"
        value-color="#22c55e"
        :label="t('alerts.rulesTable.stats.enabled')"
        :value="r.stats.value.enabled"
      />
      <TfoStatCard
        icon="warning-filled"
        accent="error"
        value-color="#ef4444"
        :label="t('alerts.rulesTable.stats.critical')"
        :value="r.stats.value.critical"
      />
      <TfoStatCard
        icon="warning-alt"
        accent="warning"
        value-color="#f59e0b"
        :label="t('alerts.rulesTable.stats.warning')"
        :value="r.stats.value.warning"
      />
    </div>

    <RulesFilterBar
      v-model:search="r.searchQuery.value"
      v-model:severity="r.severityFilter.value"
      v-model:status="r.statusFilter.value"
      :filtered-count="r.filteredRules.value.length"
      :total-count="r.rules.value.length"
      @apply="handleRefresh"
      @refresh="handleRefresh"
    />

    <RulesListSection
      :rules="r.filteredRules.value"
      @edit="r.openEdit"
      @duplicate="r.duplicate"
      @remove="r.remove"
      @toggle="r.toggle"
      @create="r.openCreate"
    />

    <AlertRuleFormModal
      v-model:show="r.showModal.value"
      :rule="r.editingRule.value"
      @save="r.save"
    />
  </div>
</template>
