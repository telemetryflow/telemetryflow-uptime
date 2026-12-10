<script setup lang="ts">
/**
 * TraceNodeGraphCard — collapsible card wrapping the service-topology
 * node graph (TraceNodeGraph). The expand/collapse toggle is local UI
 * state; the spans + trace duration come from the parent.
 */
import { ref } from "vue";
import { NTag, NCollapseTransition } from "naive-ui";
import { TfoCard, TfoIcon } from "@/platform";
import { useI18n } from "vue-i18n";
import { TraceNodeGraph } from ".";
import type { Span } from "@/types";

defineProps<{
  spans: Span[];
  traceDuration: number;
  serviceCount: number;
}>();

defineSlots<{ actions?(): unknown }>();

const { t } = useI18n();
const showNodeGraph = ref(true);
</script>

<template>
  <TfoCard class="node-graph-card">
    <template #title>
      <div
        class="node-graph-card-title"
        @click="showNodeGraph = !showNodeGraph"
      >
        <TfoIcon
          icon="network-4"
          class="header-icon"
        />
        <TfoIcon
          :icon="showNodeGraph ? 'chevron-down' : 'chevron-right'"
          class="collapse-icon"
        />
        <span class="header-title">{{ t("telemetry.traces.nodeGraph") }}</span>
      </div>
    </template>
    <template #actions>
      <div class="node-graph-card-actions">
        <slot name="actions" />
        <n-tag
          size="small"
          type="info"
          :bordered="true"
        >
          <span class="badge-count">{{ serviceCount }}</span>
          {{ t('telemetry.traces.graph.servicesLabel') }}
        </n-tag>
      </div>
    </template>
    <n-collapse-transition :show="showNodeGraph">
      <TraceNodeGraph
        :spans="spans"
        :trace-duration="traceDuration"
      />
    </n-collapse-transition>
  </TfoCard>
</template>
