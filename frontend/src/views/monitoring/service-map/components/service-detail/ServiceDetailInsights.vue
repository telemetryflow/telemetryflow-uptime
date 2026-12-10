<script setup lang="ts">
// Async-loaded section of ServiceDetailPanel: resource utilization bars +
// top endpoints. Owns its own detailed-metrics fetch so it loads and streams
// in parallel with the other panel sections.
import { ref, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import { serviceMapApi } from "@/api/service-map";
import { TfoSectionLabel } from "@/platform";
import type { ServiceNode, ServiceDetailedMetrics } from "@/api/service-map";
import {
  formatNumber,
  getUtilColor,
  getMethodTagType,
} from "./serviceDetailShared";

const props = defineProps<{
  service: ServiceNode;
}>();

const { t } = useI18n();

const loading = ref(false);
const detailedMetrics = ref<ServiceDetailedMetrics | null>(null);

// Endpoint metrics from detailed data
const topEndpoints = computed(() => {
  return detailedMetrics.value?.topEndpoints || [];
});

// Resource utilization from detailed data
const resourceUtil = computed(() => {
  return detailedMetrics.value?.resourceUtilization || null;
});

async function fetchServiceDetails() {
  if (!props.service) return;
  loading.value = true;
  try {
    // Pass service.name (as it appears in traces) for ClickHouse query
    detailedMetrics.value = await serviceMapApi.getServiceMetrics(props.service.name);
  } catch (error) {
    console.error("Failed to fetch service details:", error);
  } finally {
    loading.value = false;
  }
}

watch(
  () => props.service,
  (newService) => {
    if (newService) {
      fetchServiceDetails();
    } else {
      detailedMetrics.value = null;
    }
  },
  { immediate: true },
);
</script>

<template>
  <!-- Resource Utilization -->
  <div
    v-if="resourceUtil"
    class="detail-section"
  >
    <TfoSectionLabel icon="carbon:meter" :label="t('monitoring.serviceMap.insights.resourceUtilization')" />
    <div class="resource-bars">
      <div
        v-for="item in [
          { label: t('monitoring.serviceMap.insights.cpu'), value: resourceUtil.cpuUsage },
          { label: t('monitoring.serviceMap.insights.memory'), value: resourceUtil.memoryUsage },
          { label: t('monitoring.serviceMap.insights.disk'), value: resourceUtil.diskUsage },
          { label: t('monitoring.serviceMap.insights.network'), value: resourceUtil.networkBandwidth },
        ]"
        :key="item.label"
        class="resource-bar-item"
      >
        <div class="resource-bar-label">
          <span>{{ item.label }}</span>
          <span :style="{ color: getUtilColor(item.value), fontWeight: 600 }">{{ item.value }}%</span>
        </div>
        <div class="resource-bar-track">
          <div
            class="resource-bar-fill"
            :style="{ width: `${item.value}%`, backgroundColor: getUtilColor(item.value) }"
          />
        </div>
      </div>
    </div>
  </div>

  <!-- Top Endpoints -->
  <div
    v-if="topEndpoints.length > 0"
    class="detail-section"
  >
    <TfoSectionLabel icon="carbon:api" :label="t('monitoring.serviceMap.insights.topEndpoints')" />
    <div class="endpoints-list">
      <div
        v-for="ep in topEndpoints"
        :key="ep.path + ep.method"
        class="endpoint-item"
      >
        <div class="endpoint-header">
          <NTag
            size="tiny"
            :bordered="false"
            :type="getMethodTagType(ep.method)"
            class="tag-bold"
          >
            {{ ep.method }}
          </NTag>
          <code class="endpoint-path">{{ ep.path }}</code>
        </div>
        <div class="endpoint-metrics">
          <span class="endpoint-metric">{{ formatNumber(ep.requestRate) }} req/min</span>
          <span
            class="endpoint-metric"
            :style="{ color: ep.errorRate > 1 ? '#ef4444' : '#10b981' }"
          >{{
            ep.errorRate }}%
            err</span>
          <span class="endpoint-metric">{{ ep.avgLatency }}ms avg</span>
          <span class="endpoint-metric">{{ ep.p95Latency }}ms p95</span>
          <span
            class="endpoint-metric"
            :style="{ color: ep.p99Latency > 200 ? '#f59e0b' : '#10b981' }"
          >{{
            ep.p99Latency
          }}ms p99</span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/service-map/components/ServiceDetailPanel.scss"></style>
