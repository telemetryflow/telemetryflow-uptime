<script setup lang="ts">
// Purdue Map — thin orchestrator over useOtPurdueData. Mandatory stat row +
// a TFO filter (level/status) + the zone/link topology via the shared TfoNodeGraph.
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  TfoPageHeader,
  TfoButton,
  TfoIcon,
  TfoFilterSection,
  TfoSelect,
  TfoBadge,
  TfoSeverityBanner,
} from '@/platform';
import { useOtPurdueData } from './useOtPurdueData';
import { OtStatPanels, OtPurdueGraph } from './components';

const router = useRouter();
const {
  t,
  loading,
  statCards,
  graphNodes,
  filteredNodes,
  filteredEdges,
  filterLevel,
  filterStatus,
  levelOptions,
  statusOptions,
  resetPurdueFilters,
  refresh,
} = useOtPurdueData();

const unhealthyZones = computed(
  () => filteredNodes.value.filter((n) => n.status !== 'online').length,
);
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('network.ot.purdue.title')"
      :subtitle="t('network.ot.purdue.subtitle')"
      icon="carbon:network-3"
    >
      <template #actions>
        <TfoButton variant="secondary" size="sm" @click="router.push('/network/ot')">
          <template #icon-left><TfoIcon icon="carbon:arrow-left" /></template>
          {{ t('network.ot.title') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <!-- MANDATORY stat panel row (8 cards) — first content block -->
    <OtStatPanels :cards="statCards" />

    <!-- TFO Filter — directly after the stat-panel row (page standard) -->
    <TfoFilterSection
      :title="t('network.ot.purdue.filter.title')"
      icon="filter"
    >
      <template #actions>
        <TfoBadge :variant="filteredNodes.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredNodes.length }}</span>
          / {{ graphNodes.length }}
        </TfoBadge>
        <div class="filter-buttons">
          <TfoButton
            variant="secondary"
            size="sm"
            @click="resetPurdueFilters"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:reset" :size="14" />
            </template>
            {{ t('common.reset') }}
          </TfoButton>
          <TfoButton
            variant="primary"
            size="sm"
            :loading="loading"
            @click="refresh"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:renew" :size="14" />
            </template>
            {{ t('common.refresh') }}
          </TfoButton>
        </div>
      </template>
      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:chart-treemap" /> {{ t('network.ot.purdue.filter.level') }}
          </label>
          <TfoSelect
            v-model:value="filterLevel"
            :options="levelOptions"
            :placeholder="t('network.ot.purdue.filter.allLevels')"
            multiple
            size="small"
            clearable
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:status-change" /> {{ t('network.shared.fields.status') }}
          </label>
          <TfoSelect
            v-model:value="filterStatus"
            :options="statusOptions"
            :placeholder="t('network.ot.purdue.filter.allStatuses')"
            multiple
            size="small"
            clearable
          />
        </div>
      </div>
    </TfoFilterSection>

    <TfoSeverityBanner
      v-if="unhealthyZones > 0"
      severity="warning"
      :title="t('network.ot.purdue.banner.title')"
      :description="t('network.ot.purdue.banner.desc')"
      :count="unhealthyZones"
    />

    <OtPurdueGraph
      :title="t('network.ot.purdue.map.title')"
      :graph-title="t('network.ot.purdue.map.graphTitle')"
      :nodes="filteredNodes"
      :edges="filteredEdges"
      :loading="loading"
      :empty-text="t('network.ot.purdue.map.empty')"
    />
  </div>
</template>
