<script setup lang="ts">
import { computed } from 'vue';
import { Icon } from '@iconify/vue';
import type { AnomalyTimelinePoint } from '@/types/ai-intelligence';

const props = defineProps<{
  data: AnomalyTimelinePoint[];
  loading: boolean;
}>();

const maxTotal = computed(() => Math.max(...props.data.map((p) => p.total), 1));

function formatBucket(ts: string) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function barHeight(value: number) {
  return Math.max((value / maxTotal.value) * 100, 2);
}
</script>

<template>
  <div style="min-height:260px">
    <div
      v-if="loading"
      class="tfo-loader"
      style="display:flex;align-items:center;justify-content:center;min-height:260px"
    />
    <div
      v-else-if="!loading && data.length === 0"
      style="padding:32px;text-align:center;color:var(--text-muted)"
    >
      No timeline data available
    </div>

    <div
      v-else
      style="background:var(--bg-card);border-radius:var(--radius-md);border:1px solid var(--border-subtle);padding:var(--space-4)"
    >
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px">
        <span style="font-weight:600;font-size:14px;display:flex;align-items:center">
          <Icon
            icon="carbon:chart-bar"
            style="margin-right:6px"
          />
          Anomaly Events — Last 24 Hours
        </span>
        <div style="display:flex;gap:12px;font-size:12px;color:var(--text-muted)">
          <span style="display:flex;align-items:center;gap:4px">
            <span style="width:8px;height:8px;border-radius:50%;background:#ef4444;display:inline-block" />
            Critical
          </span>
          <span style="display:flex;align-items:center;gap:4px">
            <span style="width:8px;height:8px;border-radius:50%;background:#f59e0b;display:inline-block" />
            Warning
          </span>
        </div>
      </div>

      <div style="display:flex;align-items:flex-end;gap:4px;height:140px;overflow-x:auto;padding-bottom:4px">
        <div
          v-for="point in data"
          :key="point.bucket"
          style="display:flex;flex-direction:column;align-items:center;min-width:24px;flex:1;cursor:pointer"
          :title="`${formatBucket(point.bucket)}: ${point.total} events (${point.critical} critical, ${point.warning} warning)`"
        >
          <div style="display:flex;flex-direction:column-reverse;width:100%;height:110px;position:relative;justify-content:flex-start;align-items:stretch">
            <div
              v-if="point.critical > 0"
              style="background:#ef4444;border-radius:2px 2px 0 0;transition:height 0.3s ease"
              :style="{ height: barHeight(point.critical) + '%' }"
            />
            <div
              v-if="point.warning > 0"
              style="background:#f59e0b;transition:height 0.3s ease"
              :style="{ height: barHeight(point.warning) + '%' }"
            />
            <div
              v-if="point.total === 0"
              style="background:var(--border-subtle);border-radius:2px;height:2%"
            />
          </div>
          <div style="font-size:10px;color:var(--text-muted);margin-top:4px;white-space:nowrap;transform:rotate(-45deg);transform-origin:top left;width:32px;overflow:hidden;text-overflow:ellipsis">
            {{ formatBucket(point.bucket) }}
          </div>
        </div>
      </div>

      <!-- Stats summary -->
      <div style="display:flex;gap:24px;margin-top:20px;padding-top:12px;border-top:1px solid var(--border-subtle)">
        <div style="display:flex;flex-direction:column;gap:2px">
          <div style="font-size:11px;color:var(--text-muted)">Total Events</div>
          <div style="font-size:18px;font-weight:700">{{ data.reduce((a, p) => a + p.total, 0) }}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:2px">
          <div style="font-size:11px;color:var(--text-muted)">Critical</div>
          <div style="font-size:18px;font-weight:700;color:#ef4444">{{ data.reduce((a, p) => a + p.critical, 0) }}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:2px">
          <div style="font-size:11px;color:var(--text-muted)">Warning</div>
          <div style="font-size:18px;font-weight:700;color:#f59e0b">{{ data.reduce((a, p) => a + p.warning, 0) }}</div>
        </div>
        <div style="display:flex;flex-direction:column;gap:2px">
          <div style="font-size:11px;color:var(--text-muted)">Peak Hour</div>
          <div style="font-size:18px;font-weight:700">{{ data.length ? formatBucket(data.reduce((best, p) => p.total > best.total ? p : best).bucket) : '—' }}</div>
        </div>
      </div>
    </div>
  </div>
</template>
