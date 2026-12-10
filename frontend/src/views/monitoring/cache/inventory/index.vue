<script setup lang="ts">
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoSeverityBanner from "@/platform/components/feedback/TfoSeverityBanner.vue";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import { TfoSectionCard } from "@/platform";
import { CacheKpiRow } from "../shared/components";
import { useCacheInventory } from "./useCacheInventory";
import { InventoryFilters, InventoryTable } from "./components";
import InventoryTypeBars from "@/views/monitoring/shared/InventoryTypeBars.vue";
import { useI18n } from "vue-i18n";

const { t } = useI18n();

const DEGRADED_STATUSES = ["degraded", "unreachable"];

const {
  loading,
  rows,
  filtered,
  search,
  typeFilter,
  statusFilter,
  kpis,
  alertBanner,
  memoryByInstanceOption,
  hitRateByInstanceOption,
  goToDetail,
  reload,
} = useCacheInventory();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.cache.inventory.title')"
      icon="carbon:inventory-management"
      :subtitle="t('monitoring.cache.inventory.subtitle')"
    >
      <template #actions>
        <TfoButton size="sm" variant="ghost" @click="reload">
          <TfoIcon icon="carbon:restart" />
          {{ t('common.refresh') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <!-- 1. Stat panel row (first content block after the header) -->
    <CacheKpiRow :items="kpis" />

    <!-- 2. Filter (after the stat panel) -->
    <InventoryFilters
      v-model:search="search"
      v-model:type-filter="typeFilter"
      v-model:status-filter="statusFilter"
      :filtered-count="filtered.length"
      :total-count="rows.length"
      @apply="reload"
      @refresh="reload"
    />

    <!-- 3. Severity banner (immediately after the filter) -->
    <TfoSeverityBanner
      v-if="alertBanner"
      :severity="alertBanner.severity"
      :title="alertBanner.title"
      :description="alertBanner.description"
      :count="alertBanner.count"
    />

    <!-- 4. Graphs — instances by engine + resource-usage pair (min 2 charts) -->
    <TfoSectionCard :title="t('monitoring.cache.inventory.chart.title')" icon="carbon:chart-bar">
      <InventoryTypeBars
        :instances="filtered"
        :degraded-statuses="DEGRADED_STATUSES"
        :title="t('monitoring.cache.inventory.chart.title')"
        :subtitle="t('monitoring.cache.inventory.chart.subtitle')"
        :healthy-label="t('monitoring.cache.inventory.chart.healthy')"
        :degraded-label="t('monitoring.cache.inventory.chart.degraded')"
        :empty-text="t('monitoring.cache.inventory.chart.empty')"
        :loading="loading"
        widget-id="CHE10001"
      />
    </TfoSectionCard>

    <TfoSectionCard :title="t('monitoring.cache.inventory.resourceSection')" icon="carbon:meter">
      <div class="grid grid--2">
        <TfoChartPanel
          widget-id="CHE10002"
          signal="metrics"
          icon="carbon:memory"
          unit="B"
          :title="t('monitoring.cache.inventory.chart.memByInstance')"
          :subtitle="t('monitoring.cache.inventory.chart.memByInstanceSub')"
          :description="t('monitoring.cache.inventory.chart.memByInstanceDesc')"
          :option="memoryByInstanceOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="CHE10003"
          signal="metrics"
          icon="carbon:target"
          unit="%"
          :title="t('monitoring.cache.inventory.chart.hitByInstance')"
          :subtitle="t('monitoring.cache.inventory.chart.hitByInstanceSub')"
          :description="t('monitoring.cache.inventory.chart.hitByInstanceDesc')"
          :option="hitRateByInstanceOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
    </TfoSectionCard>

    <!-- 5. Datatable -->
    <InventoryTable :rows="filtered" :loading="loading" @row-click="goToDetail" />
  </div>
</template>
