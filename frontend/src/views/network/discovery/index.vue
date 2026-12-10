<script setup lang="ts">
// Network Discovery (NIC Wave 3) — thin orchestrator over useNetworkDiscoveryData.
import { computed } from "vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import { TfoFilterSection, TfoSelect, TfoIcon, TfoButton, TfoBadge, TfoSeverityBanner } from "@/platform";
import {
  DiscoveryStatPanels,
  DiscoveryRunForm,
  DiscoveryJobsTable,
  DiscoveryTemplatesSection,
} from "./components";
import { useNetworkDiscoveryData } from "./useNetworkDiscoveryData";

const {
  t,
  loading,
  submitting,
  jobs,
  filteredJobs,
  filterStatus,
  filterProtocol,
  statusOptions,
  resetDiscoveryFilters,
  templates,
  probeOptions,
  protocolOptions,
  form,
  statCards,
  canSubmit,
  runJob,
  refresh,
} = useNetworkDiscoveryData();

const runningJobs = computed(
  () => jobs.value.filter((j) => j.status === "running" || j.status === "pending").length,
);
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('network.discovery.title')"
      :subtitle="t('network.discovery.subtitle')"
    />

    <!-- MANDATORY stat panel row (4 cards) — first content block -->
    <DiscoveryStatPanels :cards="statCards" />

    <!-- TFO Filter — directly after the stat-panel row (page standard) -->
    <TfoFilterSection
      :title="t('network.discovery.filter.title')"
      icon="filter"
    >
      <template #actions>
        <TfoBadge :variant="filteredJobs.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredJobs.length }}</span>
          / {{ jobs.length }}
        </TfoBadge>
        <div class="filter-buttons">
          <TfoButton
            variant="secondary"
            size="sm"
            @click="resetDiscoveryFilters"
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
            :placeholder="t('network.discovery.filter.allStatuses')"
            multiple
            size="small"
            clearable
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:network-4" /> {{ t('network.discovery.filter.protocol') }}
          </label>
          <TfoSelect
            v-model:value="filterProtocol"
            :options="protocolOptions"
            :placeholder="t('network.discovery.filter.allProtocols')"
            multiple
            size="small"
            clearable
          />
        </div>
      </div>
    </TfoFilterSection>

    <TfoSeverityBanner
      v-if="runningJobs > 0"
      severity="info"
      :title="t('network.discovery.banner.title')"
      :description="t('network.discovery.banner.desc')"
      :count="runningJobs"
    />

    <!-- Run discovery form -->
    <DiscoveryRunForm
      :form="form"
      :probe-options="probeOptions"
      :protocol-options="protocolOptions"
      :can-submit="canSubmit"
      :submitting="submitting"
      @run="runJob"
    />

    <!-- Discovery jobs -->
    <DiscoveryJobsTable :jobs="filteredJobs" :loading="loading" />

    <!-- Device templates -->
    <DiscoveryTemplatesSection :templates="templates" :loading="loading" />
  </div>
</template>
