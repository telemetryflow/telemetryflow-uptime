<script setup lang="ts">
// Operations → Incidents — thin orchestrator. An incident is a firing/active
// alert instance. All state/logic lives in useIncidentsData; each section is a
// self-contained component wired here.
import { ref, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import { TfoShortcutTabs } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import { useAlertFamilyTabs } from "@/composables/useAlertFamilyTabs";
import { useLayoutStore } from "@/platform/stores/layout";
import {
  IncidentsStatPanels,
  IncidentsFilterBar,
  IncidentsListSection,
  IncidentsTrendChart,
  IncidentsStatusChart,
  IncidentDetailPanel,
} from "./components";
import { useIncidentsData } from "./useIncidentsData";
import type { Alert } from "@/types";

const { t } = useI18n();
const route = useRoute();
const layoutStore = useLayoutStore();
const c = useIncidentsData();
const chartsCollapsed = ref(false);

function openDetail(incident: Alert) {
  c.selectIncident(incident);
  layoutStore.toggleDetailPanel(true);
}

// Shared "Alerts family" shortcut rail (single source in useAlertFamilyTabs)
const alertShortcutTabs = useAlertFamilyTabs();

// Deep-link: ?incidentId=<uuid> (from the RCA Reports detail) auto-selects
// and opens that incident's detail panel after the list loads.
onMounted(async () => {
  const wanted = route.query.incidentId as string | undefined;
  if (!wanted) return;
  await c.refresh();
  const found = c.incidents.value.find((i) => i.id === wanted);
  if (found) openDetail(found);
});
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('operations.incidents.title')"
      icon="warning-alt"
      :subtitle="t('operations.incidents.subtitle')"
    />

<TfoShortcutTabs :tabs="alertShortcutTabs" />

    <IncidentsStatPanels :cards="c.statCards.value" />

    <IncidentsFilterBar
      v-model:search="c.searchQuery.value"
      v-model:severity="c.severityFilter.value"
      v-model:status="c.statusFilter.value"
      :filtered-count="c.filteredIncidents.value.length"
      :total-count="c.incidents.value.length"
      @apply="c.refresh"
      @refresh="c.refresh"
    />

    <TfoSectionCard
      :title="t('operations.incidents.charts.section')"
      icon="carbon:chart-line-data"
      v-model:collapsed="chartsCollapsed"
    >
      <div class="grid grid--2">
        <IncidentsTrendChart :series="c.severityTrend.value" :loading="c.loading.value" />
        <IncidentsStatusChart :data="c.statusBreakdown.value" :loading="c.loading.value" />
      </div>
    </TfoSectionCard>

    <IncidentsListSection
      :incidents="c.filteredIncidents.value"
      @row-click="openDetail"
      @acknowledge="c.acknowledge"
      @resolve="c.resolve"
    />

    <IncidentDetailPanel
      :incident="c.selectedIncident.value"
      @acknowledge="c.acknowledge"
      @resolve="c.resolve"
      @silence="(id: string, until: Date, reason?: string) => c.silence(id, until, reason)"
    />
  </div>
</template>
