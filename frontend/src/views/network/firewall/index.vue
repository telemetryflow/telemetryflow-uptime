<script setup lang="ts">
// Firewall Monitoring (FWM) — Security Operations console. Thin orchestrator
// over useFirewallOpsData + section components.
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { brandDefaults } from '@/config';
import { TfoPageHeader, TfoButton, TfoIcon, TfoTopListCard, TfoSectionCard, TfoFilterSection, TfoBadge, TfoTextInput, TfoSelect, TfoSeverityBanner } from '@/platform';
import { useFirewallOpsData } from './useFirewallOpsData';
import {
  FwmStatPanels,
  FwmThreatTypesSection,
  FwmRecentThreatsTable,
} from './components';

const router = useRouter();
const {
  t,
  loading,
  statCards,
  threatTypeItems,
  topSources,
  recentThreats,
  refresh,
} = useFirewallOpsData();

const criticalThreats = computed(
  () => recentThreats.value.filter((tr) => tr.severity === 'critical').length,
);

// ── Threat-feed filters ─────────────────────────────────────────────────────
const fwmFilterSearch = ref('');
const fwmFilterSeverity = ref<string[]>([]);
const fwmFilterType = ref<string[]>([]);

const fwmSeverityOptions = computed(() =>
  Array.from(new Set(recentThreats.value.map((tr) => tr.severity))).sort().map((s) => ({ label: s, value: s })),
);
const fwmTypeOptions = computed(() =>
  Array.from(new Set(recentThreats.value.map((tr) => tr.threatType))).sort().map((s) => ({ label: s, value: s })),
);
const filteredThreats = computed(() => {
  const q = fwmFilterSearch.value.trim().toLowerCase();
  const sev = fwmFilterSeverity.value;
  const ty = fwmFilterType.value;
  return recentThreats.value.filter((tr) => {
    if (sev.length && !sev.includes(tr.severity)) return false
    if (ty.length && !ty.includes(tr.threatType)) return false
    if (!q) return true
    const hay = `${tr.srcIp} ${tr.dstIp} ${tr.threatName} ${tr.ruleName}`.toLowerCase()
    return hay.includes(q)
  })
});
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('network.firewall.title')"
      :subtitle="t('network.firewall.subtitle', { company: brandDefaults.companyName })"
      icon="carbon:firewall"
    >
      <template #actions>
        <TfoButton
          variant="secondary"
          size="sm"
          @click="router.push('/network/firewall/threats')"
        >
          <template #icon-left><TfoIcon icon="carbon:warning" /></template>
          {{ t('network.firewall.feed.title') }}
        </TfoButton>
        <TfoButton
          variant="secondary"
          size="sm"
          @click="router.push('/network/firewall/rules')"
        >
          <template #icon-left><TfoIcon icon="carbon:rule" /></template>
          {{ t('network.firewall.rules.title') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <!-- MANDATORY stat panel row (8 cards) — first content block -->
    <FwmStatPanels :cards="statCards" />

    <TfoFilterSection :title="t('network.firewall.filter.title')" icon="filter">
      <template #actions>
        <TfoBadge :variant="filteredThreats.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredThreats.length }}</span>
          / {{ recentThreats.length }}
        </TfoBadge>
        <div class="filter-buttons">
          <TfoButton variant="primary" size="sm" @click="refresh">
            <template #icon-left>
              <TfoIcon icon="carbon:checkmark" :size="14" />
            </template>
            {{ t('common.apply') }}
          </TfoButton>
          <TfoButton variant="secondary" size="sm" @click="refresh">
            <template #icon-left>
              <TfoIcon icon="carbon:renew" :size="14" />
            </template>
            {{ t('common.refresh') }}
          </TfoButton>
        </div>
      </template>
      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:search" /> {{ t('common.search') }}</label>
          <TfoTextInput v-model:value="fwmFilterSearch" :placeholder="t('network.firewall.filter.search')" clearable size="small" />
        </div>
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:warning-alt" /> {{ t('network.firewall.threats.severity') }}</label>
          <TfoSelect v-model:value="fwmFilterSeverity" :options="fwmSeverityOptions" multiple size="small" clearable :placeholder="t('network.firewall.threats.severity')" />
        </div>
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:category" /> {{ t('network.firewall.threats.category') }}</label>
          <TfoSelect v-model:value="fwmFilterType" :options="fwmTypeOptions" multiple size="small" clearable :placeholder="t('network.firewall.threats.category')" />
        </div>
      </div>
    </TfoFilterSection>

    <TfoSeverityBanner
      v-if="criticalThreats > 0"
      severity="critical"
      :title="t('network.firewall.banner.title')"
      :description="t('network.firewall.banner.desc')"
      :count="criticalThreats"
    />

    <!-- Threat-type breakdown + top attacking sources -->
    <div class="grid grid--2">
      <FwmThreatTypesSection
        :items="threatTypeItems"
        :loading="loading"
      />
      <TfoSectionCard
        :title="t('network.firewall.ops.topSources.title')"
        icon="carbon:security"
        accent="warning"
      >
        <TfoTopListCard
          :title="t('network.firewall.ops.topSources.listTitle')"
          icon="carbon:security"
          :items="topSources"
          :loading="loading"
        />
      </TfoSectionCard>
    </div>

    <!-- Recent threats feed -->
    <FwmRecentThreatsTable
      :threats="filteredThreats"
      :loading="loading"
    />
  </div>
</template>
