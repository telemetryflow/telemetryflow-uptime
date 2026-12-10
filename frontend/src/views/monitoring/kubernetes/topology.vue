<script setup lang="ts">
// Kubernetes Topology Explorer (Wave 1) — thin orchestrator.
// Radar-inspired resource/traffic topology graph rendered with ECharts.
// All state/data logic lives in useK8sTopologyData; each section is a
// self-contained component. Mandatory stat row FIRST after the page header.
import { useI18n } from "vue-i18n";
import { NAlert } from "naive-ui";
import { TfoPageHeader } from "@/platform";
import {
  TopologyStatPanels,
  TopologyControls,
  TopologyGraphSection,
  TopologyDetailDrawer,
  useK8sTopologyData,
} from "./topology-components";

const { t } = useI18n();

const {
  viewMode,
  selectedNamespaces,
  showPolicyEffect,
  kindFilter,
  serviceFilter,
  namespaceOptions,
  kindOptions,
  serviceOptions,
  loading,
  visibleNodes,
  visibleEdges,
  stats,
  requiresNamespaceFilter,
  largeCluster,
  selectedNode,
  relationships,
  relationshipsLoading,
  nodeMetricsSupported,
  nodeCpuSeries,
  nodeMemorySeries,
  nodeEvents,
  nodeEventsLoading,
  openNode,
  closeNode,
  load,
} = useK8sTopologyData();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.kubernetes.topology.title')"
      :subtitle="t('monitoring.kubernetes.topology.subtitle')"
      icon="carbon:network-4"
    />

    <!-- Mandatory stat row FIRST (8 cards, real data) -->
    <TopologyStatPanels :stats="stats" />

    <!-- Large-cluster / namespace-filter guidance -->
    <NAlert
      v-if="largeCluster"
      type="warning"
      :title="t('monitoring.kubernetes.topology.largeClusterTitle')"
      class="k8s-topology-alert"
    >
      {{ requiresNamespaceFilter
        ? t('monitoring.kubernetes.topology.requiresNamespaceFilter')
        : t('monitoring.kubernetes.topology.largeClusterBody') }}
    </NAlert>

    <TopologyControls
      :view-mode="viewMode"
      :selected-namespaces="selectedNamespaces"
      :show-policy-effect="showPolicyEffect"
      :kind-filter="kindFilter"
      :service-filter="serviceFilter"
      :namespace-options="namespaceOptions"
      :kind-options="kindOptions"
      :service-options="serviceOptions"
      :loading="loading"
      @update:view-mode="(v) => (viewMode = v)"
      @update:selected-namespaces="(v) => (selectedNamespaces = v)"
      @update:show-policy-effect="(v) => (showPolicyEffect = v)"
      @update:kind-filter="(v) => (kindFilter = v)"
      @update:service-filter="(v) => (serviceFilter = v)"
      @apply="() => load()"
      @refresh="() => load()"
    />

    <TopologyGraphSection
      :nodes="visibleNodes"
      :edges="visibleEdges"
      :view-mode="viewMode"
      :show-policy-effect="showPolicyEffect"
      :loading="loading"
      @node-click="openNode"
    />

    <TopologyDetailDrawer
      :node="selectedNode"
      :relationships="relationships"
      :relationships-loading="relationshipsLoading"
      :metrics-supported="nodeMetricsSupported"
      :cpu-series="nodeCpuSeries"
      :memory-series="nodeMemorySeries"
      :events="nodeEvents"
      :events-loading="nodeEventsLoading"
      @close="closeNode"
    />
  </div>
</template>
