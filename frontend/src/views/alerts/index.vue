<script setup lang="ts">
// Alerts — thin orchestrator. Firing-alerts, severity-first (Datadog-class).
// All state/logic lives in useAlertsData; each section is a self-contained
// component wired here.
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { useAlertFamilyTabs } from "@/composables/useAlertFamilyTabs";
import { useRouter } from "vue-router";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import { TfoShortcutTabs } from "@/platform";
import type { ShortcutTab } from "@/platform";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import {
  AlertsStatPanels,
  AlertsSeverityBanner,
  AlertsTrendChart,
  AlertsTopSources,
  AlertsListSection,
  AlertsFilterBar,
} from "./components";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";
import { useAlertsData } from "./useAlertsData";

const { t } = useI18n();
const router = useRouter();
const a = useAlertsData();
const collapsed = ref(false);

function goToRules() {
  router.push("/operations/alerts/rules");
}

function filterBySource(item: TopListItem) {
  a.searchQuery.value = item.label;
}

// Shared shortcut rail — jump between all Alerts-family surfaces
const alertShortcutTabs = useAlertFamilyTabs();
</script>

<template>
  <div class="page">
    <TfoPageHeader :title="t('alerts.overview.title')" icon="notification" :subtitle="t('alerts.overview.subtitle')">
      <template #actions>
        <TfoButton variant="primary" size="sm" @click="goToRules">
          <TfoIcon icon="carbon:rule" :size="14" />{{ t('alerts.overview.actions.manageRules') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <TfoShortcutTabs :tabs="alertShortcutTabs" />

    <AlertsStatPanels :cards="a.statCards.value" />

    <AlertsFilterBar
      v-model:search="a.searchQuery.value"
      v-model:severity="a.severityFilter.value"
      v-model:status="a.statusFilter.value"
      :filtered-count="a.filteredAlerts.value.length"
      :total-count="a.alerts.value.length"
      @apply="a.refresh"
      @refresh="a.refresh"
    />

    <AlertsSeverityBanner
      :critical-count="a.criticalCount.value"
      :warning-count="a.warningCount.value"
      @manage-rules="goToRules"
    />

    <TfoSectionCard
        :title="t('alerts.trend.title')"
        icon="chart-line"
        v-model:collapsed="collapsed"
    >
    <div class="grid grid--2" style="align-items: start">
      <AlertsTrendChart :series="a.trendSeries.value" />
      <AlertsTopSources :items="a.topSources.value" @item-click="filterBySource" />
    </div>
    </TfoSectionCard>

    <AlertsListSection
      :alerts="a.filteredAlerts.value"
      :selected-alert="a.selectedAlert.value"
      @row-click="a.selectAlert"
      @acknowledge="a.acknowledge"
      @silence="a.silence"
      @resolve="a.resolve"
    />
  </div>
</template>
