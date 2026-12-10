<script setup lang="ts">
// Kubernetes Traffic Analysis Explorer (Wave 1) — thin orchestrator.
// Service-pair flows, L7 HTTP paths, DNS analytics and traffic drops, powered by
// the active eBPF/mesh traffic source (Hubble / Caretta / Istio).
// All state/data logic lives in useK8sTrafficData; each section is a
// self-contained component. Mandatory stat row FIRST after the page header.
import { useI18n } from "vue-i18n";
import { TfoPageHeader, TfoSectionCard } from "@/platform";
import {
  TrafficStatPanels,
  TrafficSourceStrip,
  TrafficControls,
  FlowsListSection,
  TopPathsSection,
  DnsAnalyticsSection,
  TrafficDropsSection,
  useK8sTrafficData,
} from "./traffic-components";

const { t } = useI18n();

const {
  namespace,
  refreshMs,
  namespaceOptions,
  loading,
  sources,
  flows,
  paths,
  dns,
  drops,
  stats,
  hasActiveSource,
  load,
} = useK8sTrafficData();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.kubernetes.traffic.title')"
      :subtitle="t('monitoring.kubernetes.traffic.subtitle')"
      icon="carbon:flow"
    />

    <!-- Mandatory stat row FIRST (8 cards, real data) -->
    <TrafficStatPanels :stats="stats" />

    <TrafficControls
      :namespace="namespace"
      :refresh-ms="refreshMs"
      :namespace-options="namespaceOptions"
      :loading="loading"
      @update:namespace="(v) => (namespace = v)"
      @update:refresh-ms="(v) => (refreshMs = v)"
      @apply="() => load()"
      @refresh="() => load()"
    />

    <!-- Active Traffic Source info strip + recommendation banner -->
    <TrafficSourceStrip :sources="sources" :has-active-source="hasActiveSource" />

    <TfoSectionCard
      :title="t('monitoring.kubernetes.traffic.flowsSectionTitle')"
      icon="carbon:flow"
    >
      <FlowsListSection :data="flows" :loading="loading" />
    </TfoSectionCard>

    <TfoSectionCard
      :title="t('monitoring.kubernetes.traffic.pathsSectionTitle')"
      icon="carbon:api"
    >
      <TopPathsSection :data="paths" :loading="loading" />
    </TfoSectionCard>

    <TfoSectionCard
      :title="t('monitoring.kubernetes.traffic.dnsSectionTitle')"
      icon="carbon:dns-services"
    >
      <DnsAnalyticsSection :data="dns" :loading="loading" />
    </TfoSectionCard>

    <TfoSectionCard
      :title="t('monitoring.kubernetes.traffic.dropsSectionTitle')"
      icon="carbon:close-outline"
    >
      <TrafficDropsSection :data="drops" :loading="loading" />
    </TfoSectionCard>
  </div>
</template>
