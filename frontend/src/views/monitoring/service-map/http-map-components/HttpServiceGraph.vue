<script setup lang="ts">
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoSectionCard, TfoEmptyState } from "@/platform";
import type { ServiceNode, ServiceDependency } from "@/api/service-map";
import ServiceNodeGraph from "../components/ServiceNodeGraph.vue";

/**
 * HTTP Service Map — node graph section.
 * Reuses ServiceNodeGraph (TFO Node Graph standard: legend bottom-left,
 * zoom top-right, fit-to-canvas already handled inside) with the HTTP subset.
 */
defineProps<{
  services: ServiceNode[];
  dependencies: ServiceDependency[];
}>();

const emit = defineEmits<{
  "service-selected": [service: ServiceNode];
  "dependency-selected": [dependency: ServiceDependency];
}>();

const { t } = useI18n();
const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    v-model:collapsed="collapsed"
    :title="t('monitoring.serviceMap.http.graphTitle')"
    icon="carbon:network-4"
  >
    <div class="graph-content">
      <ServiceNodeGraph
        v-if="dependencies.length > 0"
        :services="services"
        :dependencies="dependencies"
        @service-selected="(s: ServiceNode) => emit('service-selected', s)"
        @dependency-selected="(d: ServiceDependency) => emit('dependency-selected', d)"
      />
      <TfoEmptyState
        v-else
        icon="carbon:network-4"
        :title="t('monitoring.serviceMap.http.emptyGraphTitle')"
        :body="t('monitoring.serviceMap.http.emptyGraphDesc')"
      />
    </div>
  </TfoSectionCard>
</template>
