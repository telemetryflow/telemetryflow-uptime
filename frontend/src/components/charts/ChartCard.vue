<script setup lang="ts">
import { ref } from "vue";
import { Icon } from "@iconify/vue";
import ChartZoomModal from "./ChartZoomModal.vue";
import TfoCard from "@/platform/components/cards/TfoCard.vue";
import type { ChartDisplayType } from "./ChartTypeToggle.vue";

interface SeriesData {
  name: string;
  data: Array<[number, number]>;
  color?: string;
}

withDefaults(
  defineProps<{
    title: string;
    chartId: string;
    zoomHeight?: string;
    chartType?: ChartDisplayType;
    showChartTypeToggle?: boolean;
    series?: SeriesData[];
    unit?: string;
    tooltipSize?: "small" | "medium" | "standard";
  }>(),
  {
    zoomHeight: "80vh",
    showChartTypeToggle: true,
    unit: "",
    tooltipSize: "small",
  },
);

const emit = defineEmits<{
  (e: "update:chartType", value: ChartDisplayType): void;
}>();

const showZoom = ref(false);

function openZoom() {
  showZoom.value = true;
}

function handleChartTypeChange(type: ChartDisplayType) {
  emit("update:chartType", type);
}
</script>

<template>
  <TfoCard no-pad style="height:100%;overflow:visible;display:flex;flex-direction:column">
    <!-- Custom header -->
    <div style="display:flex;align-items:center;justify-content:space-between;width:100%;gap:8px;padding:10px 14px;border-bottom:1px solid var(--border-subtle)">
      <span style="font-size:13px;font-weight:600;color:var(--text-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1;min-width:0">{{ title }}</span>
      <div style="display:flex;align-items:center;gap:4px;flex-shrink:0">
        <!-- Feature + tool buttons injected by parent (alert, share, chart-type toggle) -->
        <slot name="header-actions" />

        <!-- Zoom — always last, in its own pill -->
        <div style="display:inline-flex;align-items:center;gap:1px;background:var(--bg-secondary,rgba(0,0,0,0.04));border:1px solid var(--border-subtle);border-radius:8px;padding:2px">
          <n-tooltip>
            <template #trigger>
              <button
                style="position:relative;display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border:none;background:transparent;border-radius:6px;cursor:pointer;color:var(--text-muted,#9ca3af);padding:0;outline:none"
                @click="openZoom"
              >
                <Icon icon="carbon:zoom-in" :width="15" :height="15" />
              </button>
            </template>
            Zoom in
          </n-tooltip>
        </div>
      </div>
    </div>

    <!-- Chart content area -->
    <div style="padding:8px;min-height:250px;flex:1;overflow:visible;position:relative">
      <slot />
    </div>
    <slot name="footer" />

    <ChartZoomModal
      v-model:show="showZoom"
      :title="title"
      :height="zoomHeight"
      :chart-type="chartType"
      :show-chart-type-toggle="showChartTypeToggle"
      :series="series"
      :unit="unit"
      :tooltip-size="tooltipSize"
      @update:chart-type="handleChartTypeChange"
    >
      <slot name="zoom-content">
        <slot />
      </slot>
    </ChartZoomModal>
  </TfoCard>
</template>
