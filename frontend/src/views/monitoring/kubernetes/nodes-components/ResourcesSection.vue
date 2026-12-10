<script setup lang="ts">
import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoIcon, TfoChartPanel, TfoSectionCard } from "@/platform";
import { NTooltip } from "naive-ui";
import { withK8sColors } from "@/utils";
import type { ChartSeries } from "@/types/dashboard";
import type { EChartsOption } from "echarts";

const props = defineProps<{
  cpuByNode: ChartSeries[];
  memoryByNode: ChartSeries[];
  diskByNode: ChartSeries[];
  networkByNode: ChartSeries[];
  /** True while the node metrics API call is in-flight */
  loading?: boolean;
}>();

const collapsed = ref(false);
const { t } = useI18n();

const cpuSeries = computed(() => withK8sColors(props.cpuByNode));
const memorySeries = computed(() => withK8sColors(props.memoryByNode));
const diskSeries = computed(() => withK8sColors(props.diskByNode));
const networkSeries = computed(() => withK8sColors(props.networkByNode));

/**
 * Show a notice when CPU and Memory charts both have no data and not loading.
 * TFO-Agent collects these via metrics-server (primary) or Kubelet /stats/summary (auto-fallback).
 * No data means TFO-Agent kubernetes collector is not active or hasn't sent data yet.
 */
const showNoAgentDataNotice = computed(
  () =>
    !props.loading &&
    props.cpuByNode.length === 0 &&
    props.memoryByNode.length === 0,
);

function toLineOption(series: ChartSeries[]): EChartsOption {
  return {
    xAxis: { type: 'time' },
    yAxis: { type: 'value' },
    series: series.map((s) => ({
      type: 'line' as const,
      name: s.name,
      data: s.data,
      itemStyle: s.color ? { color: s.color } : undefined,
      smooth: true,
    })),
  };
}

const cpuOption = computed<EChartsOption>(() => toLineOption(cpuSeries.value));
const memoryOption = computed<EChartsOption>(() => toLineOption(memorySeries.value));
const diskOption = computed<EChartsOption>(() => toLineOption(diskSeries.value));
const networkOption = computed<EChartsOption>(() => toLineOption(networkSeries.value));
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.kubernetes.nodes.sectionResourcesByNode')"
    icon="meter"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span class="section-badge badge-success"><span class="badge-number">4</span> {{ t('monitoring.kubernetes.shared.graphs') }}</span>
    </template>
      <!-- no agent data notice -->
      <div
        v-if="showNoAgentDataNotice"
        class="metrics-server-notice"
        role="note"
        :aria-label="t('monitoring.kubernetes.nodes.noAgentNoticeAria')"
      >
        <div class="notice-header">
          <TfoIcon
            icon="warning"
            class="notice-icon"
            :size="15"
            aria-hidden="true"
          />
          <strong>{{ t('monitoring.kubernetes.nodes.noDataYet') }}</strong>
          <n-tooltip
            trigger="hover"
            placement="right"
            :style="{ maxWidth: '340px' }"
          >
            <template #trigger>
              <TfoIcon
                icon="information"
                class="info-icon"
                :size="15"
                :label="t('monitoring.kubernetes.nodes.howAgentCollects')"
              />
            </template>
            <div class="tooltip-content">
              <p><strong>How TFO-Agent collects node CPU &amp; memory:</strong></p>
              <p><strong>1. Primary</strong> — Kubernetes Metrics API (<code>metrics.k8s.io</code>) via <code>metrics-server</code></p>
              <p><strong>2. Auto-fallback</strong> — Kubelet <code>/stats/summary</code> on port 10250 (no <code>metrics-server</code> needed)</p>
              <p>The active source is exposed via the <code>tfo_k8s_metrics_source</code> metric label.</p>
              <p>{{ t('monitoring.kubernetes.nodes.fsNetSourceNote') }}</p>
            </div>
          </n-tooltip>
        </div>
        <ul class="notice-list">
          <li>Ensure <strong>TFO-Agent</strong> is deployed and running in your cluster</li>
          <li>Set <code>collectors.kubernetes.enabled: true</code> in the agent config</li>
          <li>CPU/Memory: collected via <code>metrics-server</code> (primary) or Kubelet <code>/stats/summary</code> (auto-fallback)</li>
          <li>{{ t('monitoring.kubernetes.nodes.fsNetChartsNote') }}</li>
        </ul>
      </div>

      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10192"
          signal="metrics"
          icon="chart-line"
          unit="%"
          :title="t('monitoring.kubernetes.nodes.cpuByNode')"
          :subtitle="t('monitoring.kubernetes.nodes.cpuByNodeSubtitle')"
          :description="t('monitoring.kubernetes.nodes.cpuByNode')"
          :option="cpuOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10193"
          signal="metrics"
          icon="chart-line"
          unit="%"
          :title="t('monitoring.kubernetes.nodes.memByNode')"
          :subtitle="t('monitoring.kubernetes.nodes.memByNodeSubtitle')"
          :description="t('monitoring.kubernetes.nodes.memByNode')"
          :option="memoryOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
      <div class="graphs-grid">
        <TfoChartPanel
          widget-id="K8S10194"
          signal="metrics"
          icon="chart-line"
          unit="%"
          :title="t('monitoring.kubernetes.nodes.diskByNode')"
          :subtitle="t('monitoring.kubernetes.nodes.diskByNodeSubtitle')"
          :description="t('monitoring.kubernetes.nodes.diskByNode')"
          :option="diskOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10195"
          signal="metrics"
          icon="chart-line"
          unit="KiB/s"
          :title="t('monitoring.kubernetes.nodes.netByNode')"
          :subtitle="t('monitoring.kubernetes.nodes.netByNodeSubtitle')"
          :description="t('monitoring.kubernetes.nodes.netByNode')"
          :option="networkOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
  </TfoSectionCard>
</template>


<style scoped lang="scss" src="@/styles/sfc/views/monitoring/kubernetes/nodes-components/ResourcesSection.scss"></style>
