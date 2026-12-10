<script setup lang="ts">
// Async-loaded section of ServiceDetailPanel: performance metrics (TFO
// Key-Value color table) + trend stat cards.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TagBadge from "@/components/common/TagBadge.vue";
import { TfoKeyValueColor, TfoSectionLabel, type ColorKeyValueRow } from "@/platform";
import type { ServiceNode } from "@/api/service-map";
import { formatNumber, getUtilColor } from "./serviceDetailShared";

const props = defineProps<{
  service: ServiceNode;
}>();

const { t } = useI18n();

const OK = "#22c55e";
const WARN = "#f59e0b";
const ERR = "#ef4444";
const INFO = "#0ea5e9";

const perfRows = computed<ColorKeyValueRow[]>(() => {
  const m = props.service.metrics;
  return [
    { key: t("monitoring.serviceMap.perf.requestRate"), value: `${formatNumber(m.requestRate)} req/min`, icon: "carbon:meter", iconColor: INFO, mono: true },
    { key: t("monitoring.serviceMap.perf.errorRate"), value: `${m.errorRate}%`, icon: "carbon:error-outline", iconColor: m.errorRate > 1 ? ERR : OK, valueColor: m.errorRate > 1 ? ERR : OK },
    { key: t("monitoring.serviceMap.perf.successRate"), value: `${m.successRate}%`, icon: "carbon:checkmark-outline", iconColor: m.successRate >= 99 ? OK : WARN, valueColor: m.successRate >= 99 ? OK : WARN },
    { key: t("monitoring.serviceMap.perf.avgLatency"), value: `${m.avgLatency}ms`, icon: "carbon:time", iconColor: INFO, mono: true },
    { key: t("monitoring.serviceMap.perf.p50"), value: `${m.p50Latency}ms`, icon: "carbon:chart-line", iconColor: INFO, mono: true },
    { key: t("monitoring.serviceMap.perf.p75"), value: `${m.p75Latency}ms`, icon: "carbon:chart-line", iconColor: INFO, mono: true },
    { key: t("monitoring.serviceMap.perf.p90"), value: `${m.p90Latency}ms`, icon: "carbon:chart-line", iconColor: WARN, mono: true },
    { key: t("monitoring.serviceMap.perf.p95"), value: `${m.p95Latency}ms`, icon: "carbon:chart-line", iconColor: WARN, mono: true },
    { key: t("monitoring.serviceMap.perf.p99"), value: `${m.p99Latency}ms`, icon: "carbon:data-vis-4", iconColor: m.p99Latency > 500 ? ERR : OK, valueColor: m.p99Latency > 500 ? ERR : OK },
    { key: t("monitoring.serviceMap.perf.throughput"), value: `${formatNumber(m.throughput)}/min`, icon: "carbon:flow", iconColor: INFO, mono: true },
    { key: t("monitoring.serviceMap.perf.saturation"), value: `${m.saturation}%`, icon: "carbon:dashboard", iconColor: getUtilColor(m.saturation), valueColor: getUtilColor(m.saturation) },
    { key: t("monitoring.serviceMap.perf.availability"), value: `${m.availability}%`, icon: "carbon:cloud-satellite", iconColor: m.availability >= 99.9 ? OK : WARN, valueColor: m.availability >= 99.9 ? OK : WARN },
  ];
});
</script>

<template>
  <!-- Performance Metrics (TFO Key-Value color table) -->
  <div class="detail-section">
    <TfoKeyValueColor
      :title="t('monitoring.serviceMap.perf.title')"
      icon="carbon:chart-line"
      :rows="perfRows"
    />
  </div>

  <!-- Latency & Request Rate Trends -->
  <div class="detail-section">
    <TfoSectionLabel icon="carbon:chart-line" :label="t('monitoring.serviceMap.perf.trends')">
      <template #actions>
        <TagBadge
          label="24h"
          :bold="true"
          :index="0"
        />
      </template>
    </TfoSectionLabel>
    <div class="mini-charts">
      <TfoStatCard
        size="small"
        :label="t('monitoring.serviceMap.perf.avgLatency')"
        icon="carbon:time"
        value-color="#3b82f6"
        :value="`${service.metrics.avgLatency}ms`"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.serviceMap.perf.requestRate')"
        icon="carbon:activity"
        value-color="#06b6d4"
        :value="`${formatNumber(service.metrics.requestRate)}/min`"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.serviceMap.perf.errorRate')"
        icon="carbon:error-filled"
        :value-color="service.metrics.errorRate > 1 ? '#ef4444' : '#22c55e'"
        :value="`${service.metrics.errorRate}%`"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.serviceMap.perf.p99')"
        icon="carbon:data-vis-4"
        value-color="#f59e0b"
        :value="`${service.metrics.p99Latency}ms`"
      />
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/service-map/components/ServiceDetailPanel.scss"></style>
