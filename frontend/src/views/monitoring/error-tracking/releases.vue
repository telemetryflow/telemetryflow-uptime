<script setup lang="ts">
/**
 * Error Tracking — Releases (Signals → APM → Error Tracking, Phase 2).
 *
 * Thin orchestrator: stat row → releases ledger → Sentry integration. All state
 * lives in useReleases. The "view issues" action routes to the Issues List
 * filtered to the selected release.
 */
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { TfoPageHeader, TfoFilterSection, TfoSelect, TfoIcon, TfoButton, TfoBadge } from "@/platform";
import {
  ErrorNavTabs,
  ReleaseStatPanels,
  ReleasesSection,
  SentryIntegrationSection,
} from "./components";
import { useReleases } from "./useReleases";
import type { ErrorRelease } from "@/api/error-tracking";

const { t } = useI18n();
const router = useRouter();

const {
  loading,
  releases,
  filteredReleases,
  filterService,
  filterEnvironment,
  filterSymbolication,
  serviceOptions,
  environmentOptions,
  symbolicationOptions,
  resetReleaseFilters,
  stats,
  integration,
  integrationLoading,
  toggleEnabled,
  refresh,
} = useReleases();

function openRelease(release: ErrorRelease) {
  void router.push(
    `/operations/error-tracking/releases/${encodeURIComponent(release.version)}`,
  );
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.errorTracking.release.title')"
      :subtitle="t('monitoring.errorTracking.release.subtitle')"
      icon="carbon:tag"
    >
      <template #actions>
        <ErrorNavTabs />
      </template>
    </TfoPageHeader>

    <ReleaseStatPanels :stats="stats" />

    <!-- TFO Filter — directly after the stat-panel row (page standard) -->
    <TfoFilterSection
      :title="t('monitoring.errorTracking.release.filter.title')"
      icon="filter"
    >
      <template #actions>
        <TfoBadge :variant="filteredReleases.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredReleases.length }}</span>
          / {{ releases.length }}
        </TfoBadge>
        <div class="filter-buttons">
          <TfoButton
            variant="secondary"
            size="sm"
            @click="resetReleaseFilters"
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
            <TfoIcon icon="carbon:cube" /> {{ t('monitoring.errorTracking.release.filter.service') }}
          </label>
          <TfoSelect
            v-model:value="filterService"
            :options="serviceOptions"
            :placeholder="t('monitoring.errorTracking.release.filter.allServices')"
            size="small"
            clearable
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:cloud" /> {{ t('monitoring.errorTracking.release.filter.environment') }}
          </label>
          <TfoSelect
            v-model:value="filterEnvironment"
            :options="environmentOptions"
            :placeholder="t('monitoring.errorTracking.release.filter.allEnvironments')"
            size="small"
            clearable
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:debug" /> {{ t('monitoring.errorTracking.release.filter.symbolication') }}
          </label>
          <TfoSelect
            v-model:value="filterSymbolication"
            :options="symbolicationOptions"
            :placeholder="t('monitoring.errorTracking.release.filter.allSymbolication')"
            size="small"
            clearable
          />
        </div>
      </div>
    </TfoFilterSection>

    <ReleasesSection
      :releases="filteredReleases"
      :loading="loading"
      @open-release="openRelease"
    />

    <SentryIntegrationSection
      :integration="integration"
      :loading="integrationLoading"
      @toggle-enabled="toggleEnabled"
    />
  </div>
</template>
