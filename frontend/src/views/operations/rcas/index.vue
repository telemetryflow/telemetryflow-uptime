<script setup lang="ts">
// Operations → RCA Reports — thin orchestrator (Events page pattern):
// stat panels, filter bar, datatable + right detail panel. All state and
// logic live in useRcasData; each section is a self-contained component.
import { useI18n } from "vue-i18n";
import { useRoute, useRouter } from "vue-router";
import { onMounted, watch } from "vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import { TfoShortcutTabs } from "@/platform";
import { useAlertFamilyTabs } from "@/composables/useAlertFamilyTabs";
import { useLayoutStore } from "@/platform/stores/layout";
import {
  RcasStatPanels,
  RcasFilterBar,
  RcasChartsSection,
  RcasListSection,
  RcaDetailPanel,
} from "./components";
import { useRcasData } from "./useRcasData";

const { t } = useI18n();
const route = useRoute();
const router = useRouter();
const c = useRcasData();

// Shared "Alerts family" shortcut rail (single source in useAlertFamilyTabs)
const alertShortcutTabs = useAlertFamilyTabs();
const layoutStore = useLayoutStore();

// Deep-link support: /operations/rcas?incidentId=… opens that incident's RCA
// in the detail panel (postmortem panel "View RCA Report" routes here).
async function openFromRoute() {
  const incidentId = route.query.incidentId as string | undefined;
  if (!incidentId) return;
  // Wait for the list refresh so the row (and its incident title) exists.
  await c.ready();
  const row = c.rows.value.find((r) => r.incidentId === incidentId);
  if (row) {
    void c.selectRca(row);
    layoutStore.toggleDetailPanel(true);
    // Strip the query param so a later in-page row click isn't shadowed.
    void router.replace({ query: { ...route.query, incidentId: undefined } });
  }
}

onMounted(openFromRoute);
// Same-component navigation never re-mounts — react to query changes too.
watch(() => route.query.incidentId, (v, old) => {
  if (v && v !== old) void openFromRoute();
});
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('operations.rcas.title')"
      icon="ai-status"
      :subtitle="t('operations.rcas.subtitle')"
    />

    <TfoShortcutTabs :tabs="alertShortcutTabs" />

    <RcasStatPanels :cards="c.statCards.value" />

    <RcasFilterBar
      v-model:search="c.searchQuery.value"
      v-model:status="c.statusFilter.value"
      :filtered-count="c.filteredRows.value.length"
      :total-count="c.rows.value.length"
      @apply="c.applyFilters"
      @refresh="c.refresh"
    />

    <RcasChartsSection
      :rows="c.filteredRows.value"
      :loading="c.loading.value"
    />

    <RcasListSection
      :rows="c.filteredRows.value"
      :loading="c.loading.value"
      @select="c.selectRca"
    />

    <RcaDetailPanel
      :rca="c.selectedRca.value"
      :content="c.detailRca.value?.content ?? null"
      :loading="c.detailLoading.value"
    />
  </div>
</template>
