<script setup lang="ts">
// OT Tag Browser — thin orchestrator over useOtTagsData.
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import {
  TfoPageHeader,
  TfoButton,
  TfoIcon,
  TfoFilterSection,
  TfoSelect,
  TfoSeverityBanner,
} from '@/platform';
import { useOtTagsData } from './useOtTagsData';
import { OtTagsTable, OtStatPanels } from './components';

const router = useRouter();
const {
  t,
  loading,
  tags,
  statCards,
  deviceFilter,
  qualityFilter,
  deviceOptions,
  qualityOptions,
  applyFilters,
  resetFilters,
} = useOtTagsData();

const lowQualityTags = computed(
  () => tags.value.filter((tag) => tag.lastQuality !== 'good').length,
);
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('network.ot.tags.title')"
      :subtitle="t('network.ot.tags.subtitle')"
      icon="carbon:tag"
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
          v-model:value="deviceFilter"
          :options="deviceOptions"
          clearable
          filterable
          size="small"
          :placeholder="t('network.ot.tags.filter.device')"
        />
        <TfoSelect
          v-model:value="qualityFilter"
          :options="qualityOptions"
          clearable
          size="small"
          :placeholder="t('network.ot.tags.filter.quality')"
        />
      </div>
    </TfoFilterSection>

    <TfoSeverityBanner
      v-if="lowQualityTags > 0"
      severity="warning"
      :title="t('network.ot.tags.banner.title')"
      :description="t('network.ot.tags.banner.desc')"
      :count="lowQualityTags"
    />

    <OtTagsTable :tags="tags" :loading="loading" />
  </div>
</template>
