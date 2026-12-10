<script setup lang="ts">
// Firewall Rule Analytics — thin orchestrator over useFirewallRulesData.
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
import { useFirewallRulesData } from './useFirewallRulesData';
import { FwmStatPanels, FwmRulesTable } from './components';

const router = useRouter();
const {
  t,
  loading,
  rules,
  filteredRules,
  search,
  selectedDeviceId,
  deviceOptions,
  statCards,
} = useFirewallRulesData();

const riskyRules = computed(
  () => rules.value.filter((r) => r.unused || r.shadowed || r.permissive || r.duplicate).length,
);
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('network.firewall.rules.title')"
      :subtitle="t('network.firewall.rules.subtitle')"
      icon="carbon:rule"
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

    <TfoFilterSection :title="t('network.firewall.rules.deviceFilter')" icon="filter">
      <div class="grid grid--3">
        <TfoSelect
          v-model:value="selectedDeviceId"
          :options="deviceOptions"
          size="small"
          :placeholder="t('network.firewall.rules.selectDevice')"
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
      v-if="riskyRules > 0"
      severity="warning"
      :title="t('network.firewall.rules.banner.title')"
      :description="t('network.firewall.rules.banner.desc')"
      :count="riskyRules"
    />

    <FwmRulesTable
      :rules="filteredRules"
      :loading="loading"
    />
  </div>
</template>
