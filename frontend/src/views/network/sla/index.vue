<script setup lang="ts">
// Network SLA report (NIC Wave 4) — thin orchestrator over useNetworkSlaData.
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import { TfoSeverityBanner } from "@/platform";
import { SlaStatPanels, SlaFilters, SlaSummary } from "./components";
import { useNetworkSlaData } from "./useNetworkSlaData";

const { t, loading, deviceOptions, form, sla, statCards, canQuery, loadSla } =
  useNetworkSlaData();
</script>

<template>
  <div class="page">
    <TfoPageHeader :title="t('network.sla.title')" :subtitle="t('network.sla.subtitle')" />

    <!-- MANDATORY stat panel row (4 cards) — first content block -->
    <SlaStatPanels :cards="statCards" />

    <!-- Device + range + target filter -->
    <SlaFilters
      :form="form"
      :device-options="deviceOptions"
      :can-query="canQuery"
      :loading="loading"
      @query="loadSla"
    />

    <TfoSeverityBanner
      v-if="sla?.breached"
      severity="critical"
      :title="t('network.sla.banner.title')"
      :description="t('network.sla.banner.desc')"
    />

    <!-- SLA breakdown -->
    <SlaSummary :sla="sla" />
  </div>
</template>
