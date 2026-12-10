<script setup lang="ts">
// Network Overview — thin orchestrator. All state/data logic lives in
// useNetworkOverviewData; every visual section is a self-contained component.
import { useI18n } from "vue-i18n";
import { NButton } from "naive-ui";
import { TfoPageHeader, TfoIcon, TfoFilterSection, TfoSelect, TfoButton, TfoBadge } from "@/platform";
import { useNetworkOverviewData } from "./useNetworkOverviewData";

const { t } = useI18n();
import {
  NetworkOverviewStatPanels,
  NetworkOverviewAlertBanner,
  NetworkOverviewHealthSection,
  NetworkOverviewTrafficSection,
  NetworkOverviewEventsSection,
  NetworkOverviewQuickLinks,
} from "./components";

const {
  loading,
  kpis,
  devices,
  filteredDevices,
  filterStatus,
  filterClass,
  filterSite,
  statusOptions,
  classOptions,
  siteOptions,
  resetOverviewFilters,
  refresh,
  bannerVisible,
  bannerCount,
  bannerTitle,
  bannerDescription,
  healthSegments,
  topBandwidthItems,
  topErrorItems,
  saturatedItems,
  trafficOption,
  recentTraps,
  goTo,
  goDevices,
  goDevice,
  goTraffic,
  goTraps,
} = useNetworkOverviewData();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('network.overview.title')"
      :subtitle="t('network.overview.subtitle')"
      icon="carbon:network-3"
    >
      <template #actions>
        <NButton size="small" @click="goDevices">
          <template #icon><TfoIcon icon="carbon:network-4" /></template>
          {{ t('network.overview.actions.devices') }}
        </NButton>
        <NButton size="small" @click="goTraffic">
          <template #icon><TfoIcon icon="carbon:analytics" /></template>
          {{ t('network.overview.actions.traffic') }}
        </NButton>
      </template>
    </TfoPageHeader>

    <NetworkOverviewStatPanels :kpis="kpis" />

    <!-- TFO Filter — directly after the stat-panel row (scopes device widgets) -->
    <TfoFilterSection
      :title="t('network.overview.filter.title')"
      icon="filter"
    >
      <template #actions>
        <TfoBadge :variant="filteredDevices.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredDevices.length }}</span>
          / {{ devices.length }}
        </TfoBadge>
        <div class="filter-buttons">
          <TfoButton
            variant="secondary"
            size="sm"
            @click="resetOverviewFilters"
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
            <TfoIcon icon="carbon:status-change" /> {{ t('network.shared.fields.status') }}
          </label>
          <TfoSelect
            v-model:value="filterStatus"
            :options="statusOptions"
            :placeholder="t('network.overview.filter.allStatuses')"
            multiple
            size="small"
            clearable
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:category" /> {{ t('network.overview.filter.deviceClass') }}
          </label>
          <TfoSelect
            v-model:value="filterClass"
            :options="classOptions"
            :placeholder="t('network.overview.filter.allClasses')"
            multiple
            size="small"
            clearable
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:location" /> {{ t('network.overview.filter.site') }}
          </label>
          <TfoSelect
            v-model:value="filterSite"
            :options="siteOptions"
            :placeholder="t('network.overview.filter.allSites')"
            multiple
            size="small"
            clearable
          />
        </div>
      </div>
    </TfoFilterSection>

    <NetworkOverviewAlertBanner
      v-if="bannerVisible"
      :count="bannerCount"
      :title="bannerTitle"
      :description="bannerDescription"
      @view-devices="goDevices"
      @view-traps="goTraps"
    />

    <NetworkOverviewHealthSection
      :segments="healthSegments"
      :bandwidth-items="topBandwidthItems"
      :loading="loading"
      @segment-click="goDevices"
      @talker-click="goTraffic"
    />

    <NetworkOverviewTrafficSection
      :traffic-option="trafficOption"
      :error-items="topErrorItems"
      :saturated-items="saturatedItems"
      :loading="loading"
      @link-click="goDevice"
    />

    <NetworkOverviewEventsSection :traps="recentTraps" :loading="loading" @view-trap="goTraps" @view-all="goTraps" />

    <NetworkOverviewQuickLinks @navigate="goTo" />
  </div>
</template>
