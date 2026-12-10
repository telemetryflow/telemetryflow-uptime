<script setup lang="ts">
import { ref, computed } from "vue";
import { Icon } from "@iconify/vue";
import TimeSeriesChart from "./TimeSeriesChart.vue";
import ChartZoomModal from "./ChartZoomModal.vue";
interface DataSeries {
  name: string;
  data: Array<[number, number]>;
}

const props = withDefaults(
  defineProps<{
    title: string;
    icon?: string;
    iconClass?: string;
    value?: string;
    series: DataSeries[];
    unit?: string;
    height?: string;
    showLegend?: boolean;
    defaultChartType?: "line" | "area" | "bar";
    tooltipSize?: "small" | "medium" | "standard";
  }>(),
  {
    height: "160px",
    showLegend: true,
    defaultChartType: "line",
    tooltipSize: "small",
  },
);

// Chart type state
type ChartType = "line" | "area" | "bar";
const chartType = ref<ChartType>(props.defaultChartType);

// Zoom modal state
const showZoomModal = ref(false);

function openZoomModal() {
  showZoomModal.value = true;
}

const BADGE_PALETTE = [
  { color: "#3b82f6", bg: "rgba(59,130,246,0.12)" },
  { color: "#10b981", bg: "rgba(16,185,129,0.12)" },
  { color: "#f59e0b", bg: "rgba(245,158,11,0.12)" },
  { color: "#8b5cf6", bg: "rgba(139,92,246,0.12)" },
  { color: "#06b6d4", bg: "rgba(6,182,212,0.12)" },
] as const;

const valueBadges = computed(() => {
  if (!props.value) return [];
  return props.value
    .split("/")
    .map((part, i) => ({
      text: part.trim(),
      ...BADGE_PALETTE[i % BADGE_PALETTE.length],
    }))
    .filter(b => b.text.length > 0);
});
</script>

<template>
  <div style="border:1px solid var(--border-subtle,#e5e7eb);border-radius:8px;overflow:hidden;background:var(--bg-card)">
    <div style="display:flex;flex-direction:column;gap:2px;padding:10px 14px;border-bottom:1px solid rgba(128,128,128,0.2)">
      <!-- Row 1: Icon · Title · Controls -->
      <div style="display:flex;align-items:center;gap:8px;width:100%">
        <Icon
          v-if="icon"
          :icon="icon"
          :class="iconClass"
          style="font-size:18px;flex-shrink:0"
        />
        <span style="flex-shrink:0;font-size:0.875rem;font-weight:600;color:var(--text-primary);letter-spacing:0.01em">{{ title }}</span>

        <!-- Chart Controls — aligned with title on the right -->
        <div style="display:flex;align-items:center;gap:4px;margin-left:auto">
          <div style="display:flex;align-items:center;gap:1px;background:var(--bg-secondary,rgba(0,0,0,0.04));border:1px solid var(--border-subtle);border-radius:6px;padding:1px">
            <button
              v-for="opt in [
                { type: 'line' as ChartType, icon: 'carbon:chart-line' },
                { type: 'area' as ChartType, icon: 'carbon:chart-area' },
                { type: 'bar' as ChartType, icon: 'carbon:chart-bar' },
              ]"
              :key="opt.type"
              :style="{ display:'flex', alignItems:'center', justifyContent:'center', width:'24px', height:'20px', border:'none', borderRadius:'4px', background: chartType === opt.type ? 'rgba(59,130,246,0.12)' : 'transparent', color: chartType === opt.type ? 'var(--primary,#3b82f6)' : 'var(--text-muted,#9ca3af)', cursor:'pointer', padding:'2px' }"
              @click="chartType = opt.type"
            >
              <Icon :icon="opt.icon" :width="12" :height="12" />
            </button>
          </div>
          <button
            style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;border:none;background:transparent;border-radius:4px;cursor:pointer;color:var(--text-muted,#9ca3af);padding:2px"
            @click="openZoomModal"
          >
            <Icon icon="carbon:zoom-in" :width="14" :height="14" />
          </button>
        </div>
      </div>

      <!-- Row 2: Value — colorful badges with "of" separator -->
      <div
        v-if="valueBadges.length"
        style="display:flex;align-items:center;flex-wrap:wrap;gap:4px;padding-left:26px"
      >
        <template v-for="(badge, i) in valueBadges" :key="badge.text">
          <span
            :style="{ display:'inline-block', fontFamily:'SF Mono,Monaco,Courier New,monospace', fontSize:'0.6875rem', fontWeight:'600', whiteSpace:'nowrap', padding:'1px 7px', borderRadius:'4px', lineHeight:'1.6', letterSpacing:'0.01em', color: badge.color, background: badge.bg }"
          >{{ badge.text }}</span>
          <span
            v-if="i < valueBadges.length - 1"
            style="font-size:0.6rem;font-weight:500;color:var(--text-muted,#9ca3af);text-transform:uppercase;letter-spacing:0.05em;user-select:none"
          >of</span>
        </template>
      </div>
    </div>

    <div style="padding:8px 8px 12px 8px">
      <TimeSeriesChart
        :series="series"
        :height="height"
        :show-legend="showLegend"
        :show-zoom="false"
        tooltip-mode="compact"
        :unit="unit"
        :chart-type="chartType"
        :tooltip-size="tooltipSize"
        no-sync
        hide-time-badge
      />
    </div>

    <!-- Zoom Modal -->
    <ChartZoomModal
      v-model:show="showZoomModal"
      v-model:chart-type="chartType"
      :title="title"
      :series="series"
      :unit="unit"
      :tooltip-size="tooltipSize"
      embed-chart
      height="80vh"
    />
  </div>
</template>
