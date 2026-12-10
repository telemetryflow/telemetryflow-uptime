<script setup lang="ts">
// OT Devices — thin orchestrator over useOtDevicesData.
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
import { useOtDevicesData } from './useOtDevicesData';
import { OtDevicesTable, OtStatPanels } from './components';

const router = useRouter();
const {
  t,
  loading,
  devices,
  statCards,
  protocolFilter,
  statusFilter,
  levelFilter,
  protocolOptions,
  statusOptions,
  levelOptions,
  applyFilters,
  resetFilters,
} = useOtDevicesData();

const unhealthyDevices = computed(
  () => devices.value.filter((d) => d.status !== 'up').length,
);
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('network.ot.devices.title')"
      :subtitle="t('network.ot.devices.subtitle')"
      icon="carbon:chip"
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
          :placeholder="t('network.ot.devices.filter.protocol')"
        />
        <TfoSelect
          v-model:value="statusFilter"
          :options="statusOptions"
          clearable
          size="small"
          :placeholder="t('network.ot.devices.filter.status')"
        />
        <TfoSelect
          v-model:value="levelFilter"
          :options="levelOptions"
          clearable
          size="small"
          :placeholder="t('network.ot.devices.filter.level')"
        />
      </div>
    </TfoFilterSection>

    <TfoSeverityBanner
      v-if="unhealthyDevices > 0"
      severity="warning"
      :title="t('network.ot.devices.banner.title')"
      :description="t('network.ot.devices.banner.desc')"
      :count="unhealthyDevices"
    />

    <OtDevicesTable :devices="devices" :loading="loading" />
  </div>
</template>
