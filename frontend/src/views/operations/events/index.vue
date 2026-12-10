<script setup lang="ts">
// Operations → Events — thin orchestrator. Alert lifecycle activity feed
// derived from alert instances. All state/logic lives in useEventsData.
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import { TfoShortcutTabs } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import { useAlertFamilyTabs } from "@/composables/useAlertFamilyTabs";
import {
  EventsStatPanels,
  EventsFilterBar,
  EventsListSection,
  EventsTrendChart,
  EventsTypeChart,
} from "./components";
import { useEventsData } from "./useEventsData";

const { t } = useI18n();
const c = useEventsData();
const chartsCollapsed = ref(false);

// Shared "Alerts family" shortcut rail (single source in useAlertFamilyTabs)
const alertShortcutTabs = useAlertFamilyTabs();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('operations.events.title')"
      icon="list"
      :subtitle="t('operations.events.subtitle')"
    />

<TfoShortcutTabs :tabs="alertShortcutTabs" />

    <EventsStatPanels :cards="c.statCards.value" />

    <EventsFilterBar
      v-model:search="c.searchQuery.value"
      v-model:type="c.typeFilter.value"
      v-model:severity="c.severityFilter.value"
      :filtered-count="c.filteredEvents.value.length"
      :total-count="c.events.value.length"
      @apply="c.refresh"
      @refresh="c.refresh"
    />

    <TfoSectionCard
      :title="t('operations.events.charts.section')"
      icon="carbon:chart-line-data"
      v-model:collapsed="chartsCollapsed"
    >
      <div class="grid grid--2">
        <EventsTrendChart :series="c.typeTrend.value" :loading="c.loading.value" />
        <EventsTypeChart :data="c.typeBreakdown.value" :loading="c.loading.value" />
      </div>
    </TfoSectionCard>

    <EventsListSection :events="c.filteredEvents.value" />
  </div>
</template>
