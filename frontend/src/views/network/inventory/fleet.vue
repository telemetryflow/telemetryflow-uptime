<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import {
  TfoPageHeader, TfoIcon, TfoButton, TfoHealthDonut, TfoGauge, TfoTopListCard,
  TfoSectionCard, TfoUsageMeter, TfoHealthGrid, TfoSeverityBanner, TfoEmptyState,
} from '@/platform'
import { useNetFleetData } from './useNetFleetData'
import { NetInventoryStatPanels } from './components'

const { t } = useI18n()
const router = useRouter()
const {
  stats, loading,
  healthSegments, typeItems, siteItems, vendorItems, healthTiles,
  downCount, reachabilityPct, gaugeColor,
} = useNetFleetData()

function goList(query: Record<string, string> = {}) {
  router.push({ path: '/network/inventory', query })
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('network.inventory.fleet.title')"
      :subtitle="t('network.inventory.fleet.subtitle')"
      icon="carbon:chart-network"
    >
      <template #actions>
        <TfoButton
          variant="secondary"
          @click="goList()"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:list" />
          </template>
          {{ t('network.inventory.fleet.deviceList') }}
        </TfoButton>
        <TfoButton
          variant="primary"
          to="/network/inventory/add"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:add" />
          </template>
          {{ t('network.inventory.actions.registerDevice') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <NetInventoryStatPanels
      v-if="stats"
      :stats="stats"
      :reachability-pct="reachabilityPct"
    />

    <TfoSectionCard
      v-if="downCount > 0"
      :title="t('network.inventory.fleet.degradationSectionTitle')"
      icon="carbon:warning-alt-filled"
      accent="error"
    >
      <TfoSeverityBanner
        severity="critical"
        :title="t('network.inventory.fleet.degradationTitle')"
        :description="t('network.inventory.fleet.degradationDescription')"
        :count="downCount"
      />
    </TfoSectionCard>

    <!-- Fleet health · reachability · composition -->
    <TfoSectionCard
      :title="t('network.inventory.fleet.overviewTitle')"
      icon="carbon:dashboard"
      accent="primary"
    >
    <div class="grid grid--3">
      <TfoHealthDonut
        :title="t('network.inventory.fleet.fleetHealth')"
        icon="carbon:network-3"
        :segments="healthSegments"
        :loading="loading"
        :total-label="t('network.inventory.fleet.devices')"
      />
      <TfoGauge
        :value="reachabilityPct"
        :max="100"
        :label="t('network.inventory.stats.reachability')"
        unit="%"
        :color="gaugeColor"
        :height="236"
      />
      <TfoTopListCard
        :title="t('network.inventory.fleet.devicesByType')"
        icon="carbon:category"
        :items="typeItems"
        :loading="loading"
        :viewport-rows="5"
        @item-click="(item) => goList({ type: item.label })"
      />
    </div>
    </TfoSectionCard>

    <!-- PRTG-style per-device status grid -->
    <TfoSectionCard
      :title="t('network.inventory.fleet.statusGrid')"
      :subtitle="t('network.inventory.fleet.statusGridSubtitle')"
      icon="carbon:grid"
    >
      <TfoEmptyState
        v-if="!loading && healthTiles.length === 0"
        :title="t('network.inventory.fleet.emptyTitle')"
        :body="t('network.inventory.fleet.emptyBody')"
        icon="carbon:network-4"
      />
      <TfoHealthGrid
        v-else
        :tiles="healthTiles"
        :loading="loading"
        :uptime-label="t('network.inventory.fleet.uptime')"
        :alerts-label="t('network.inventory.detail.fields.errorCount')"
        :empty-text="t('network.inventory.fleet.emptyBody')"
        @tile-click="(id) => goList({ search: id })"
      />
    </TfoSectionCard>

    <!-- Site & vendor distribution -->
    <div class="grid grid--2">
      <TfoSectionCard
        :title="t('network.inventory.fleet.devicesBySite')"
        icon="carbon:location"
        accent="info"
      >
        <TfoTopListCard
          :title="t('network.inventory.fleet.devicesBySiteList')"
          icon="carbon:location"
          :items="siteItems"
          :loading="loading"
          :viewport-rows="6"
          @item-click="(item) => goList({ site: item.label })"
        />
      </TfoSectionCard>
      <TfoSectionCard
        :title="t('network.inventory.fleet.topVendors')"
        :subtitle="t('network.inventory.fleet.topVendorsSubtitle')"
        icon="carbon:chip"
      >
        <TfoEmptyState
          v-if="!loading && vendorItems.length === 0"
          :title="t('network.inventory.fleet.emptyTitle')"
          :body="t('network.inventory.fleet.emptyBody')"
          icon="carbon:chip"
        />
        <TfoUsageMeter
          v-else
          :items="vendorItems"
        />
      </TfoSectionCard>
    </div>
  </div>
</template>
