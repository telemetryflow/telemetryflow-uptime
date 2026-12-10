<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoButton, TfoIcon, TfoPageHeader, TfoSeverityBanner, TfoSectionCard, TfoChartPanel } from "@/platform";
import { useInventory } from "./useInventory";
import InventoryTypeBars from "@/views/monitoring/shared/InventoryTypeBars.vue";
import { barFromTopList } from "../shared/queueOverviewHelpers";

const { t } = useI18n();
import { InventoryStatPanels, InventoryTable, InventoryFilters } from "./components";

const DEGRADED_STATUSES = ["degraded", "unreachable"];

const {
  loading,
  instances,
  stats,
  degradedInstances,
  hasDegraded,
  search,
  typeFilter,
  statusFilter,
  filtered,
  typeOptions,
  statusOptions,
  loadData,
  onAction,
  goToDetail,
} = useInventory();

// 2nd graph (mandatory): instance count grouped by health status.
const statusBarOption = computed(() => {
  const counts = new Map<string, number>();
  for (const i of filtered.value) counts.set(i.status, (counts.get(i.status) ?? 0) + 1);
  const items = [...counts.entries()].map(([label, value]) => ({ label, value, percent: 0 }));
  return barFromTopList(items, { color: "#6366f1" });
});
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.queue.inventory.title')"
      icon="carbon:inventory-management"
      :subtitle="t('monitoring.queue.inventory.subtitle')"
    >
      <template #actions>
        <TfoButton size="sm" @click="loadData">
          <template #icon-left>
            <TfoIcon icon="carbon:renew" />
          </template>
          {{ t('common.refresh') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <InventoryStatPanels :stats="stats" />

    <InventoryFilters
      v-model:search="search"
      v-model:type-filter="typeFilter"
      v-model:status-filter="statusFilter"
      :type-options="typeOptions"
      :status-options="statusOptions"
      :filtered-count="filtered.length"
      :total-count="instances.length"
      @apply="loadData"
      @refresh="loadData"
    />

    <TfoSeverityBanner
      v-if="hasDegraded"
      severity="warning"
      :count="degradedInstances.length"
      :title="t('monitoring.queue.inventory.attentionRequired')"
      :description="t('monitoring.queue.inventory.attentionDesc')"
    />

    <!-- Graphs (≥2): instances by engine type + by health status, after the filter -->
    <TfoSectionCard :title="t('monitoring.queue.inventory.chart.title')" icon="carbon:chart-bar">
      <div class="grid grid--2">
        <InventoryTypeBars
          :instances="filtered"
          :degraded-statuses="DEGRADED_STATUSES"
          :title="t('monitoring.queue.inventory.chart.title')"
          :subtitle="t('monitoring.queue.inventory.chart.subtitle')"
          :healthy-label="t('monitoring.queue.inventory.chart.healthy')"
          :degraded-label="t('monitoring.queue.inventory.chart.degraded')"
          :empty-text="t('monitoring.queue.inventory.chart.empty')"
          :loading="loading"
          widget-id="QUE10001"
        />
        <TfoChartPanel
          widget-id="QUE10002"
          signal="metrics"
          icon="carbon:chart-bar"
          unit="instances"
          :title="t('monitoring.queue.inventory.statusChart.title')"
          :subtitle="t('monitoring.queue.inventory.statusChart.subtitle')"
          :description="t('monitoring.queue.inventory.statusChart.desc')"
          :option="statusBarOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
    </TfoSectionCard>

    <InventoryTable
      :instances="filtered"
      :loading="loading"
      @action="onAction"
      @row-click="goToDetail"
    />
  </div>
</template>
