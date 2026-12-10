<script setup lang="ts">
// OT discovered assets — thin orchestrator over useOtAssetsData.
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  TfoPageHeader,
  TfoButton,
  TfoIcon,
  TfoFilterSection,
  TfoSelect,
  TfoTextInput,
  TfoSeverityBanner,
} from '@/platform';
import { useOtAssetsData } from './useOtAssetsData';
import { OtAssetsTable, OtStatPanels } from './components';

const router = useRouter();
const {
  t,
  loading,
  assets,
  filteredAssets,
  search,
  statCards,
  protocolFilter,
  protocolOptions,
  applyFilters,
  resetFilters,
} = useOtAssetsData();

const STALE_ASSET_MS = 5 * 60 * 1000;
const staleAssets = computed(
  () =>
    assets.value.filter(
      (a) => Date.now() - new Date(a.lastSeenAt).getTime() > STALE_ASSET_MS,
    ).length,
);
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('network.ot.assets.title')"
      :subtitle="t('network.ot.assets.subtitle')"
      icon="carbon:asset"
    >
      <template #actions>
        <TfoButton variant="secondary" size="sm" @click="router.push('/network/ot')">
          <template #icon-left><TfoIcon icon="carbon:arrow-left" /></template>
          {{ t('network.ot.title') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <!-- MANDATORY stat panel row (4 cards) — first content block -->
    <OtStatPanels :cards="statCards" />

    <TfoFilterSection :title="t('network.ot.filters')" icon="filter">
      <template #actions>
        <TfoButton variant="primary" size="sm" @click="applyFilters">
          <template #icon-left><TfoIcon icon="carbon:checkmark" /></template>
          {{ t('common.apply') }}
        </TfoButton>
        <TfoButton variant="ghost" size="sm" @click="resetFilters">
          <template #icon-left><TfoIcon icon="carbon:renew" /></template>
          {{ t('common.reset') }}
        </TfoButton>
      </template>
      <div class="grid grid--3">
        <TfoSelect
          v-model:value="protocolFilter"
          :options="protocolOptions"
          clearable
          size="small"
          :placeholder="t('network.ot.assets.filter.protocol')"
        />
        <TfoTextInput
          v-model:value="search"
          clearable
          size="small"
          :placeholder="t('common.searchPlaceholder')"
        />
      </div>
    </TfoFilterSection>

    <TfoSeverityBanner
      v-if="staleAssets > 0"
      severity="warning"
      :title="t('network.ot.assets.banner.title')"
      :description="t('network.ot.assets.banner.desc')"
      :count="staleAssets"
    />

    <OtAssetsTable :assets="filteredAssets" :loading="loading" />
  </div>
</template>
