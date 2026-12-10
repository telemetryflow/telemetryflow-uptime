<script setup lang="ts">
// OT Alarm Console — thin orchestrator over useOtAlarmsData.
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
import { useOtAlarmsData } from './useOtAlarmsData';
import { OtAlarmsTable, OtStatPanels } from './components';

const router = useRouter();
const {
  t,
  loading,
  alarms,
  statCards,
  severityFilter,
  deviceFilter,
  stateFilter,
  severityOptions,
  stateOptions,
  deviceOptions,
  applyFilters,
  resetFilters,
} = useOtAlarmsData();

const activeAlarms = computed(
  () => alarms.value.filter((a) => a.state === 'active').length,
);
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('network.ot.alarms.title')"
      :subtitle="t('network.ot.alarms.subtitle')"
      icon="carbon:alarm"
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
          v-model:value="severityFilter"
          :options="severityOptions"
          clearable
          size="small"
          :placeholder="t('network.ot.alarms.filter.severity')"
        />
        <TfoSelect
          v-model:value="deviceFilter"
          :options="deviceOptions"
          clearable
          filterable
          size="small"
          :placeholder="t('network.ot.alarms.filter.device')"
        />
        <TfoSelect
          v-model:value="stateFilter"
          :options="stateOptions"
          clearable
          size="small"
          :placeholder="t('network.ot.alarms.filter.state')"
        />
      </div>
    </TfoFilterSection>

    <TfoSeverityBanner
      v-if="activeAlarms > 0"
      severity="warning"
      :title="t('network.ot.alarms.banner.title')"
      :description="t('network.ot.alarms.banner.desc')"
      :count="activeAlarms"
    />

    <OtAlarmsTable :alarms="alarms" :loading="loading" />
  </div>
</template>
