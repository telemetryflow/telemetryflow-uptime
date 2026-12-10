<script setup lang="ts">
// Operations → Flares — thin orchestrator. A flare is an agent diagnostic
// bundle (zip) uploaded to the platform for incident/diagnosis workflows. All
// state/logic lives in useFlaresData; each section is a self-contained component.
import { ref, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useRoute } from "vue-router";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import {
  FlaresStatPanels,
  FlaresFilterBar,
  FlaresListSection,
  FlaresTrendChart,
  FlaresStatusChart,
  FlareDetailPanel,
} from "./components";
import { useFlaresData } from "./useFlaresData";
import type { PublicFlare } from "@/api/flares";

const { t } = useI18n();
const route = useRoute();
const layoutStore = useLayoutStore();
const c = useFlaresData();
const chartsCollapsed = ref(false);

function openDetail(flare: PublicFlare) {
  c.selectFlare(flare);
  layoutStore.toggleDetailPanel(true);
}

// Deep-link: ?flareId=<uuid> auto-selects and opens that flare's detail panel.
onMounted(async () => {
  const wanted = route.query.flareId as string | undefined;
  if (!wanted) return;
  await c.refresh();
  const found = c.flares.value.find((f) => f.id === wanted);
  if (found) openDetail(found);
});
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('operations.flares.title')"
      icon="data-vis-1"
      :subtitle="t('operations.flares.subtitle')"
    />

    <FlaresStatPanels :cards="c.statCards.value" />

    <FlaresFilterBar
      v-model:search="c.searchQuery.value"
      v-model:status="c.statusFilter.value"
      v-model:link="c.linkFilter.value"
      :filtered-count="c.filteredFlares.value.length"
      :total-count="c.flares.value.length"
      @apply="c.refresh"
      @refresh="c.refresh"
    />

    <TfoSectionCard
      :title="t('operations.flares.charts.section')"
      icon="carbon:chart-line-data"
      v-model:collapsed="chartsCollapsed"
    >
      <div class="grid grid--2">
        <FlaresTrendChart :series="c.statusTrend.value" :loading="c.loading.value" />
        <FlaresStatusChart :data="c.statusBreakdown.value" :loading="c.loading.value" />
      </div>
    </TfoSectionCard>

    <FlaresListSection
      :flares="c.filteredFlares.value"
      @row-click="openDetail"
      @download="c.download"
    />

    <FlareDetailPanel
      :flare="c.selectedFlare.value"
      :downloading="c.downloadingId.value === c.selectedFlare.value?.id"
      @download="c.download"
    />
  </div>
</template>
