<script setup lang="ts">
import { computed, type CSSProperties } from 'vue';
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';

const props = defineProps<{
  icon: string;
  iconColor?: string;
  iconBg?: string;
  title: string;
  titleSuffix?: string; // Time range suffix like "(1H)" - rendered with accent color
  value: string | number;
  suffix?: string; // Value suffix like "ms"
  valueColor?: string;
  trend?: number;
  trendLabel?: string;
  trendDesc?: string;
  size?: 'small' | 'default';
}>();

function formatTrend(trend: number): string {
  if (trend > 0) return `+${trend}%`;
  if (trend < 0) return `${trend}%`;
  return '0%';
}

const cardStyle = computed<CSSProperties>(() => ({
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  padding: props.size === 'small' ? '16px 20px' : '20px',
  borderRadius: props.size === 'small' ? '8px' : '12px',
  minWidth: '0',
  minHeight: '90px',
  flex: props.size === 'small' ? '1 1 140px' : '1 1 180px',
  transition: 'box-shadow 0.2s ease',
  borderTop: '1px solid var(--border-subtle)',
  borderRight: '1px solid var(--border-subtle)',
  borderBottom: '1px solid var(--border-subtle)',
  borderLeft: `${props.size === 'small' ? '3px' : '4px'} solid ${props.iconColor || 'var(--primary)'}`,
  background: 'var(--bg-card, var(--bg-secondary))',
  boxShadow: 'var(--card-shadow, 0 2px 8px rgba(0,0,0,0.08))',
}));

const statIconStyle = computed(() => ({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: props.size === 'small' ? '26px' : '32px',
  height: props.size === 'small' ? '26px' : '32px',
  borderRadius: props.size === 'small' ? '6px' : '8px',
  flexShrink: '0',
  backgroundColor: props.iconBg || 'rgba(59, 130, 246, 0.1)',
}));

const statIconInnerStyle = computed(() => ({
  color: props.iconColor || 'var(--primary)',
  fontSize: props.size === 'small' ? '14px' : '18px',
}));

const titleStyle = computed(() => ({
  fontSize: props.size === 'small' ? '0.75rem' : '0.875rem',
  fontWeight: '700',
  color: 'var(--text-muted)',
}));

const titleSuffixStyle = computed(() => ({
  color: props.iconColor || 'var(--primary)',
  fontWeight: '600',
  opacity: '0.9',
  marginLeft: '5px',
}));

const valueStyle = computed<CSSProperties>(() => ({
  fontSize: props.size === 'small' ? '1.75rem' : '3rem',
  fontWeight: '700',
  lineHeight: '1',
  wordBreak: 'break-word',
  textAlign: 'right',
  color: 'var(--text-primary)',
}));

const trendStyle = computed(() => {
  const base = {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: props.size === 'small' ? '0.7rem' : '0.8125rem',
  };
  if (props.trend === undefined) return base;
  if (props.trend > 0) return { ...base, color: 'var(--tfo-success)' };
  if (props.trend < 0) return { ...base, color: 'var(--tfo-error)' };
  return { ...base, color: 'var(--text-muted)' };
});
</script>

<template>
  <div :style="cardStyle">
    <div style="display:flex;flex-direction:column;align-items:center;justify-content:space-between;width:100%;gap:16px">
      <div style="display:flex;flex-direction:column;justify-content:center;gap:8px;min-width:0;width:100%;order:2">
        <div style="display:flex;align-items:center;gap:10px">
          <div :style="statIconStyle">
            <TfoIcon
              :icon="icon"
              :style="statIconInnerStyle"
            />
          </div>
          <span :style="titleStyle">{{ title }}<span
            v-if="titleSuffix"
            :style="titleSuffixStyle"
          > {{ titleSuffix }}</span></span>
        </div>
        <div
          v-if="trend !== undefined"
          :style="trendStyle"
        >
          <TfoIcon
            v-if="trend > 0"
            icon="carbon:arrow-up"
            :style="{ fontSize: props.size === 'small' ? '12px' : '14px' }"
          />
          <TfoIcon
            v-else-if="trend < 0"
            icon="carbon:arrow-down"
            :style="{ fontSize: props.size === 'small' ? '12px' : '14px' }"
          />
          <span
            v-else
            :style="{ fontSize: props.size === 'small' ? '12px' : '14px' }"
          >-</span>
          <span style="font-weight:500">{{ trendLabel || formatTrend(trend) }}</span>
        </div>
      </div>
      <div style="display:flex;align-items:center;justify-content:center;text-align:center;width:100%;order:1">
        <div :style="valueStyle">
          {{ typeof value === 'number' ? value.toLocaleString() : value }}<span
            v-if="suffix"
            style="font-size:0.5em;font-weight:500;opacity:0.7;margin-left:2px"
          >{{ suffix }}</span>
        </div>
      </div>
    </div>
  </div>
</template>
