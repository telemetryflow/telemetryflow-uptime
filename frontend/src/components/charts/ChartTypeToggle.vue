<script setup lang="ts">
export type ChartDisplayType = "line" | "area" | "bar";

withDefaults(
  defineProps<{
    modelValue: ChartDisplayType;
    showBar?: boolean;
    showExpand?: boolean;
  }>(),
  {
    showBar: true,
    showExpand: true,
  },
);

const emit = defineEmits<{
  (e: "update:modelValue", value: ChartDisplayType): void;
  (e: "expand"): void;
}>();

function setType(type: ChartDisplayType) {
  emit("update:modelValue", type);
}

// Mini graph SVG paths
const linePath = "M2,14 L6,10 L10,12 L14,6 L18,8 L22,4";
const areaPath = "M2,14 L6,10 L10,12 L14,6 L18,8 L22,4 L22,16 L2,16 Z";
const barRects = [
  { x: 2, width: 4, height: 8, y: 8 },
  { x: 8, width: 4, height: 12, y: 4 },
  { x: 14, width: 4, height: 6, y: 10 },
  { x: 20, width: 4, height: 10, y: 6 },
];
</script>

<template>
  <div style="display:flex;align-items:center;gap:2px;background:var(--bg-secondary,rgba(0,0,0,0.04));border:1px solid var(--border-subtle);border-radius:6px;padding:2px">
    <button
      :style="{ display:'flex', alignItems:'center', justifyContent:'center', width:'28px', height:'22px', border:'none', borderRadius:'4px', background: modelValue === 'line' ? 'rgba(59,130,246,0.12)' : 'transparent', color: modelValue === 'line' ? 'var(--primary,#3b82f6)' : 'var(--text-muted,#9ca3af)', cursor:'pointer', padding:'2px' }"
      title="Line"
      @click="setType('line')"
    >
      <svg viewBox="0 0 24 18" style="width:20px;height:14px">
        <path :d="linePath" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>

    <button
      :style="{ display:'flex', alignItems:'center', justifyContent:'center', width:'28px', height:'22px', border:'none', borderRadius:'4px', background: modelValue === 'area' ? 'rgba(59,130,246,0.12)' : 'transparent', color: modelValue === 'area' ? 'var(--primary,#3b82f6)' : 'var(--text-muted,#9ca3af)', cursor:'pointer', padding:'2px' }"
      title="Area"
      @click="setType('area')"
    >
      <svg viewBox="0 0 24 18" style="width:20px;height:14px">
        <path :d="areaPath" fill="currentColor" opacity="0.3" />
        <path :d="linePath" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>

    <button
      v-if="showBar"
      :style="{ display:'flex', alignItems:'center', justifyContent:'center', width:'28px', height:'22px', border:'none', borderRadius:'4px', background: modelValue === 'bar' ? 'rgba(59,130,246,0.12)' : 'transparent', color: modelValue === 'bar' ? 'var(--primary,#3b82f6)' : 'var(--text-muted,#9ca3af)', cursor:'pointer', padding:'2px' }"
      title="Bar"
      @click="setType('bar')"
    >
      <svg viewBox="0 0 26 18" style="width:20px;height:14px">
        <rect v-for="(r, i) in barRects" :key="i" :x="r.x" :y="r.y" :width="r.width" :height="r.height" rx="1" fill="currentColor" />
      </svg>
    </button>
  </div>
</template>
