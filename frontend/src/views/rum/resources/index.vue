<script setup lang="ts">
// RUM Resources — thin orchestrator. Resource-timing rows (/resources) with a
// slowest-resources ranking + a by-host breakdown. Stat row first, then filter,
// then chart sections, then the resources table.
import { useI18n } from "vue-i18n";
import { TfoPageHeader } from "@/platform";
import { RumFilter } from "../components";
import {
  RumResourcesStatRow,
  RumResourcesSlowestSection,
  RumResourcesByTypeSection,
  RumResourcesTable,
} from "./components";
import { useRumResourcesData } from "./useRumResourcesData";

const { t } = useI18n();

const {
  loading,
  resources,
  slowest,
  byHost,
  avgDuration,
  p95Duration,
  slowestDuration,
  errorResponses,
  distinctHosts,
  getCount,
  postCount,
  total,
  page,
  pageSize,
  draftFilter,
  updateFilter,
  applyFilters,
  resetFilters,
  changePage,
} = useRumResourcesData();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('rum.resources.title')"
      :subtitle="t('rum.resources.subtitle')"
      icon="carbon:data-table"
    />

    <RumResourcesStatRow
      :total-resources="total"
      :avg-duration="avgDuration"
      :p95-duration="p95Duration"
      :slowest-duration="slowestDuration"
      :error-responses="errorResponses"
      :distinct-hosts="distinctHosts"
      :get-count="getCount"
      :post-count="postCount"
    />

    <RumFilter
      :filter-state="draftFilter"
      @update:filter="updateFilter"
      @apply="applyFilters"
      @refresh="resetFilters"
    />

    <RumResourcesSlowestSection :slowest="slowest" :loading="loading" />
    <RumResourcesByTypeSection :by-host="byHost" :loading="loading" />

    <RumResourcesTable
      :rows="resources"
      :loading="loading"
      remote
      :total="total"
      :page="page"
      :page-size="pageSize"
      @update:page="changePage"
    />
  </div>
</template>
