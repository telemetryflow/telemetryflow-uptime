<script setup lang="ts">
// Firewall Threat Feed — thin orchestrator over useFirewallThreatsData.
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
import { useFirewallThreatsData } from './useFirewallThreatsData';
import { FwmThreatFeedTable, FwmStatPanels } from './components';

const router = useRouter();
const {
  t,
  loading,
  threats,
  statCards,
  severityFilter,
  threatTypeFilter,
  deviceFilter,
  srcIp,
  dstIp,
  severityOptions,
  threatTypeOptions,
  deviceOptions,
  applyFilters,
  resetFilters,
  criticalCount,
} = useFirewallThreatsData();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('network.firewall.feed.title')"
      :subtitle="t('network.firewall.feed.subtitle')"
      icon="carbon:warning"
    >
      <template #actions>
        <TfoButton
          variant="secondary"
          size="sm"
          @click="router.push('/network/firewall')"
        >
          <template #icon-left><TfoIcon icon="carbon:arrow-left" /></template>
          {{ t('network.firewall.title') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <!-- MANDATORY stat panel row (4 cards) — first content block -->
    <FwmStatPanels :cards="statCards" />

    <TfoFilterSection :title="t('network.firewall.feed.filters')" icon="filter">
      <template #actions>
        <TfoButton
          variant="primary"
          size="sm"
          @click="applyFilters"
        >
          <template #icon-left><TfoIcon icon="carbon:checkmark" /></template>
          {{ t('common.apply') }}
        </TfoButton>
        <TfoButton
          variant="ghost"
          size="sm"
          @click="resetFilters"
        >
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
          :placeholder="t('network.firewall.feed.filter.severity')"
        />
        <TfoSelect
          v-model:value="threatTypeFilter"
          :options="threatTypeOptions"
          clearable
          size="small"
          :placeholder="t('network.firewall.feed.filter.threatType')"
        />
        <TfoSelect
          v-model:value="deviceFilter"
          :options="deviceOptions"
          clearable
          size="small"
          :placeholder="t('network.firewall.feed.filter.device')"
        />
        <TfoTextInput
          v-model:value="srcIp"
          clearable
          size="small"
          :placeholder="t('network.firewall.feed.filter.srcIp')"
        />
        <TfoTextInput
          v-model:value="dstIp"
          clearable
          size="small"
          :placeholder="t('network.firewall.feed.filter.dstIp')"
        />
      </div>
    </TfoFilterSection>

    <TfoSeverityBanner
      v-if="criticalCount > 0"
      severity="critical"
      :title="t('network.firewall.feed.banner.title')"
      :description="t('network.firewall.feed.banner.desc')"
      :count="criticalCount"
    />

    <FwmThreatFeedTable
      :threats="threats"
      :loading="loading"
    />
  </div>
</template>
