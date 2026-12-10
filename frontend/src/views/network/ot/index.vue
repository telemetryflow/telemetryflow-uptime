<script setup lang="ts">
// OT / Industrial Monitoring (OTM) — Industrial overview. Thin orchestrator
// over useOtOverviewData + section components.
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { TfoPageHeader, TfoButton, TfoIcon, TfoFilterSection, TfoBadge, TfoTextInput, TfoSelect, TfoSeverityBanner } from '@/platform';
import { useOtOverviewData } from './useOtOverviewData';
import { OtStatPanels, OtBreakdownSection, OtRecentAlarmsTable } from './components';

const router = useRouter();
const {
  t,
  loading,
  statCards,
  levelItems,
  protocolItems,
  recentAlarms,
  refresh,
} = useOtOverviewData();

const activeAlarms = computed(
  () => recentAlarms.value.filter((a) => a.state === 'active').length,
);

// ── Alarm filters ───────────────────────────────────────────────────────────
const otFilterSearch = ref('');
const otFilterSeverity = ref<string[]>([]);
const otFilterState = ref<string[]>([]);

const otSeverityOptions = computed(() =>
  Array.from(new Set(recentAlarms.value.map((a) => a.severity))).sort().map((s) => ({ label: s, value: s })),
);
const otStateOptions = computed(() =>
  Array.from(new Set(recentAlarms.value.map((a) => a.state))).sort().map((s) => ({ label: s, value: s })),
);
const filteredAlarms = computed(() => {
  const q = otFilterSearch.value.trim().toLowerCase();
  const sev = otFilterSeverity.value;
  const st = otFilterState.value;
  return recentAlarms.value.filter((a) => {
    if (sev.length && !sev.includes(a.severity)) return false
    if (st.length && !st.includes(a.state)) return false
    if (!q) return true
    const hay = `${a.deviceName} ${a.alarmType} ${a.tagName} ${a.message}`.toLowerCase()
    return hay.includes(q)
  })
});
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('network.ot.title')"
      :subtitle="t('network.ot.subtitle')"
      icon="carbon:iot-platform"
    >
      <template #actions>
        <TfoButton
          variant="secondary"
          size="sm"
          @click="router.push('/network/ot/purdue')"
        >
          <template #icon-left><TfoIcon icon="carbon:network-3" /></template>
          {{ t('network.ot.purdue.title') }}
        </TfoButton>
        <TfoButton
          variant="secondary"
          size="sm"
          @click="router.push('/network/ot/alarms')"
        >
          <template #icon-left><TfoIcon icon="carbon:alarm" /></template>
          {{ t('network.ot.alarms.title') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <!-- MANDATORY stat panel row (8 cards) — first content block -->
    <OtStatPanels :cards="statCards" />

    <TfoFilterSection :title="t('network.ot.filter.title')" icon="filter">
      <template #actions>
        <TfoBadge :variant="filteredAlarms.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredAlarms.length }}</span>
          / {{ recentAlarms.length }}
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
          <TfoTextInput v-model:value="otFilterSearch" :placeholder="t('network.ot.filter.search')" clearable size="small" />
        </div>
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:warning-alt" /> {{ t('network.firewall.threats.severity') }}</label>
          <TfoSelect v-model:value="otFilterSeverity" :options="otSeverityOptions" multiple size="small" clearable :placeholder="t('network.firewall.threats.severity')" />
        </div>
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:status-change" /> {{ t('network.shared.fields.status') }}</label>
          <TfoSelect v-model:value="otFilterState" :options="otStateOptions" multiple size="small" clearable :placeholder="t('network.shared.fields.status')" />
        </div>
      </div>
    </TfoFilterSection>

    <TfoSeverityBanner
      v-if="activeAlarms > 0"
      severity="warning"
      :title="t('network.ot.banner.title')"
      :description="t('network.ot.banner.desc')"
      :count="activeAlarms"
    />

    <!-- By Purdue Level + By Protocol breakdowns -->
    <div class="grid grid--2">
      <OtBreakdownSection
        :title="t('network.ot.byLevel.title')"
        :subtitle="t('network.ot.byLevel.subtitle')"
        icon="carbon:network-3"
        accent="primary"
        :items="levelItems"
        :loading="loading"
        :empty-text="t('network.ot.byLevel.empty')"
      />
      <OtBreakdownSection
        :title="t('network.ot.byProtocol.title')"
        :subtitle="t('network.ot.byProtocol.subtitle')"
        icon="carbon:connect"
        accent="info"
        :items="protocolItems"
        :loading="loading"
        :empty-text="t('network.ot.byProtocol.empty')"
      />
    </div>

    <!-- Recent alarms feed -->
    <OtRecentAlarmsTable
      :alarms="filteredAlarms"
      :loading="loading"
    />
  </div>
</template>
