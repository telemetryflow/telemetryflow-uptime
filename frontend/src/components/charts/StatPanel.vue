<script setup lang="ts">
import { computed } from "vue";
import { Icon } from "@iconify/vue";
import { formatCompactNumber } from "@/utils/format";

const props = withDefaults(
  defineProps<{
    title: string;
    titleSuffix?: string; // Time range suffix like "(1H)" - rendered with accent color
    value: number | string;
    valueColor?: string; // Custom color for the value text (e.g., severity color)
    unit?: string;
    icon?: string;
    iconColor?: string; // Custom color for the icon (overrides default)
    trend?: "up" | "down" | "stable";
    trendValue?: string;
    trendSuffix?: string; // Suffix text after trend value (e.g., "vs 1H")
    statusIcon?: string; // Custom status icon instead of trend
    statusColor?: "success" | "warning" | "error" | "info"; // Color for status icon
    color?:
      | "primary"
      | "success"
      | "warning"
      | "error"
      | "info"
      | "purple"
      | "default";
    size?: "default" | "small";
    showCompact?: boolean; // Whether to format numbers with K, M, B suffixes
  }>(),
  {
    color: "primary",
    trend: "stable",
    size: "default",
    showCompact: true,
  },
);

const iconStyle = computed(() => {
  const color = props.iconColor ?? borderColor.value;
  return { color, background: `${color}18` };
});

const borderColor = computed(() => {
  const colors: Record<string, string> = {
    primary: "#0d9488",
    success: "#22c55e",
    warning: "#f59e0b",
    error: "#ef4444",
    info: "#06b6d4",
    purple: "#8b5cf6",
    default: "#6b7280",
  };
  return colors[props.color] || colors.primary;
});

const trendIcon = computed(() => {
  if (props.trend === "up") return "carbon:arrow-up";
  if (props.trend === "down") return "carbon:arrow-down";
  return "carbon:subtract";
});

const trendColor = computed(() => {
  if (props.trend === "up") return "text-green-500";
  if (props.trend === "down") return "text-red-500";
  return "text-gray-500";
});

const statusIconColor = computed(() => {
  const colors: Record<string, string> = {
    success: "#22c55e",
    warning: "#f59e0b",
    error: "#ef4444",
    info: "#06b6d4",
  };
  return colors[props.statusColor || "success"];
});

const formattedValue = computed(() => {
  // If showCompact is false or value is a string, return as-is
  if (!props.showCompact || typeof props.value === "string") {
    return props.value;
  }
  // Otherwise format as compact number
  return formatCompactNumber(props.value);
});

const iconSize = computed(() => {
  return props.size === "small" ? 14 : 18;
});
</script>

<template>
  <div
    class="stat-panel card"
    :style="{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: size === 'small' ? '12px' : '16px',
      padding: size === 'small' ? '12px 16px' : '16px 20px',
      background: 'var(--bg-card)',
      border: '1px solid var(--border-subtle)',
      borderLeft: (size === 'small' ? '3px' : '4px') + ' solid ' + borderColor,
      borderRadius: size === 'small' ? '10px' : 'var(--radius-md,12px)',
      minHeight: size === 'small' ? '75px' : '110px',
    }"
  >
    <div style="display:flex;flex-direction:column;gap:8px;min-width:0;flex:1">
      <div style="display:flex;align-items:center;gap:8px">
        <div
          v-if="icon"
          :style="{ ...iconStyle, display:'flex', alignItems:'center', justifyContent:'center', width: size === 'small' ? '24px' : '28px', height: size === 'small' ? '24px' : '28px', borderRadius:'6px', flexShrink:'0' }"
        >
          <Icon :icon="icon" :width="iconSize" :height="iconSize" />
        </div>
        <span :style="{ fontSize: size === 'small' ? '0.65rem' : '0.75rem', fontWeight:'600', color:'var(--text-muted,#9ca3af)', textTransform:'uppercase', letterSpacing:'0.02em' }">
          {{ title }}<span v-if="titleSuffix" :style="{ fontWeight:'700', marginLeft:'5px', textTransform:'lowercase', color: borderColor }">{{ titleSuffix }}</span>
        </span>
      </div>
      <div
        :style="{ fontSize: size === 'small' ? '1.5rem' : '2rem', fontWeight:'700', color: valueColor ? valueColor : size === 'small' ? borderColor : 'var(--text-primary)', lineHeight:'1' }"
      >
        {{ formattedValue }}
        <span v-if="unit" style="font-size:0.75rem;font-weight:400;color:var(--text-muted,#9ca3af);margin-left:4px">{{ unit }}</span>
      </div>
      <div v-if="statusIcon" style="display:flex;align-items:center;gap:4px;min-height:16px">
        <Icon :icon="statusIcon" :width="14" :height="14" :style="{ color: statusIconColor }" />
      </div>
      <div
        v-else-if="trendValue && trend !== 'stable'"
        :class="trendColor"
        style="display:flex;align-items:center;gap:4px;font-size:0.6875rem;font-weight:500;min-height:16px"
      >
        <Icon :icon="trendIcon" :width="12" :height="12" />
        <span>{{ trendValue }}</span>
        <span v-if="trendSuffix" style="color:var(--text-muted,#9ca3af);font-weight:400;margin-left:2px">{{ trendSuffix }}</span>
      </div>
    </div>
    <div
      v-if="$slots.chart"
      :style="{ flexShrink:'0', width: size === 'small' ? '60px' : '140px', height: size === 'small' ? '40px' : '70px', display:'flex', alignItems:'center', justifyContent:'center', overflow:'hidden' }"
    >
      <slot name="chart" />
    </div>
  </div>
</template>
