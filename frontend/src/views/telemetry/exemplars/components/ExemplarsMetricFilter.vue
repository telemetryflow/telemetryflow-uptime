<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoIcon, TfoFilterSection, TfoBadge } from "@/platform";
import { NTag, NButton } from "naive-ui";

const { t } = useI18n();

interface Props {
  metricNames: string[];
  selectedMetric: string;
  getMetricColor: (name: string) => "info" | "success" | "warning" | "error";
}

const props = withDefaults(defineProps<Props>(), {
  metricNames: () => [],
  selectedMetric: "",
});

const emit = defineEmits<{
  "filter-change": [metric: string];
  apply: [];
  refresh: [];
}>();

const filteredCount = computed(() =>
  props.selectedMetric ? 1 : props.metricNames.length,
);

function onTagClick(metric: string) {
  emit("filter-change", props.selectedMetric === metric ? "" : metric);
}
</script>

<template>
  <TfoFilterSection :title="t('telemetry.exemplars.metrics')" icon="filter" collapsible>
    <template #actions>
      <TfoBadge :variant="filteredCount > 0 ? 'success' : 'error'">
        <span class="badge-number">{{ filteredCount }}</span>
        / {{ metricNames.length }}
      </TfoBadge>
      <div class="filter-buttons">
        <NButton type="primary" size="small" @click="emit('apply')">
          <template #icon><TfoIcon icon="carbon:checkmark" /></template>
          {{ t('common.apply') }}
        </NButton>
        <NButton ghost size="small" class="filter-btn-ghost" @click="emit('refresh')">
          <template #icon><TfoIcon icon="carbon:restart" /></template>
          {{ t('common.refresh') }}
        </NButton>
      </div>
    </template>
    <div class="filters-row">
      <NTag
        v-for="metric in metricNames"
        :key="metric"
        :type="getMetricColor(metric)"
        :bordered="false"
        round
        size="medium"
        class="metric-tag"
        :class="{ 'metric-tag-dim': selectedMetric && selectedMetric !== metric }"
        @click="onTagClick(metric)"
      >
        <template #icon>
          <TfoIcon :icon="selectedMetric === metric ? 'checkmark' : 'chart-line'" />
        </template>
        {{ metric }}
      </NTag>
    </div>
  </TfoFilterSection>
</template>
