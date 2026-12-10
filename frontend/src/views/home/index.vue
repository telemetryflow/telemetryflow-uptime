<script setup lang="ts">
// Overview page — thin orchestrator.
//
// The page is split into 4 independent, self-fetching section components.
// Each is loaded as its own async chunk via defineAsyncComponent so the
// browser fetches all 4 chunks in parallel, and each component fetches its
// own data on mount and renders its own skeleton. Nothing blocks anything
// else → faster first paint + truly parallel loading.
//
// Sections:
//   1. OverviewStatPanels — 8 KPI cards (useOverviewStats)
//   2. OverviewCharts     — 4 chart panels (Request rate / Latency / Errors / Log dist)
//   3. OverviewDataTable  — Services overview table
//   4. OverviewQuickLinks — static shortcut card
import { defineAsyncComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import TfoPageHeader from '@/platform/components/layout/TfoPageHeader.vue'
import TfoButton from '@/platform/components/buttons/TfoButton.vue'
import TfoIcon from '@/platform/components/icons/TfoIcon.vue'

const OverviewStatPanels = defineAsyncComponent(() => import('./components/OverviewStatPanels.vue'))
const OverviewCharts     = defineAsyncComponent(() => import('./components/OverviewCharts.vue'))
const OverviewDataTable  = defineAsyncComponent(() => import('./components/OverviewDataTable.vue'))
const OverviewQuickLinks = defineAsyncComponent(() => import('./components/OverviewQuickLinks.vue'))

const { t } = useI18n()
</script>

<template>
  <div class="page">
    <TfoPageHeader :title="t('page.home.title')" icon="home" :subtitle="t('page.home.subtitle')">
      <template #actions>
        <TfoButton variant="primary" size="sm" to="/dashboards">
          <TfoIcon icon="dashboard" :size="14" />{{ t('home.actions.openDashboards') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <!-- 1. KPI stat panels -->
    <OverviewStatPanels />

    <!-- 2. Chart panels -->
    <OverviewCharts />

    <!-- 3. Services data table -->
    <OverviewDataTable />

    <!-- 4. Quick links -->
    <OverviewQuickLinks />
  </div>
</template>
