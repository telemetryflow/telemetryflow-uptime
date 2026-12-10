<script setup lang="ts">
// Network Topology hub — thin orchestrator. Data logic lives in
// useNetworkTopologyData; sections are self-contained components.
import { useI18n } from "vue-i18n";
import { TfoPageHeader } from "@/platform";
import { useNetworkTopologyData } from "./useNetworkTopologyData";
import { TopologyStatChips, TopologySourceGrid, TopologyLiveGraph } from "./components";

const { t } = useI18n();
const { sources, statChips, open } = useNetworkTopologyData();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('network.topology.title')"
      :subtitle="t('network.topology.subtitle')"
      icon="carbon:node"
    />

    <TopologyStatChips :chips="statChips" />

    <TopologyLiveGraph />

    <TopologySourceGrid :sources="sources" @open="open" />
  </div>
</template>
