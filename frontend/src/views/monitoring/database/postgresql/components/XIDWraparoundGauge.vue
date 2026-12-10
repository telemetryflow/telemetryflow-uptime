<script setup lang="ts">
import { computed } from 'vue';
import { NProgress, NSpace, NTag } from 'naive-ui';

const props = defineProps<{
  xidAgePct: number;
}>();

const gaugeColor = computed(() => {
  const pct = props.xidAgePct;
  if (pct < 30) return '#18a058';      // green
  if (pct < 50) return '#f0a020';      // yellow
  if (pct < 70) return '#e8801a';      // orange
  return '#d03050';                     // red
});

const severityTag = computed(() => {
  const pct = props.xidAgePct;
  if (pct < 30) return { type: 'success' as const, label: 'Healthy' };
  if (pct < 50) return { type: 'warning' as const, label: 'Caution' };
  if (pct < 70) return { type: 'warning' as const, label: 'Warning' };
  return { type: 'error' as const, label: 'Critical' };
});
</script>

<template>
  <NSpace
    vertical
    align="center"
    class="xid-gauge"
  >
    <NProgress
      type="circle"
      :percentage="xidAgePct"
      :color="gaugeColor"
      :rail-color="'#e5e7eb'"
      :stroke-width="10"
      :indicator-text-color="gaugeColor"
    >
      {{ xidAgePct.toFixed(1) }}%
    </NProgress>
    <NSpace align="center">
      <span class="text-sm text-gray-500">XID Age Status</span>
      <NTag
        :type="severityTag.type"
        size="small"
      >
        {{ severityTag.label }}
      </NTag>
    </NSpace>
    <div class="text-xs text-gray-400 text-center">
      Transaction ID wraparound threshold. When XID age approaches 100%, the database will freeze transactions.
    </div>
  </NSpace>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/postgresql/components/XIDWraparoundGauge.scss"></style>
