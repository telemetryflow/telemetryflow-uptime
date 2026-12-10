<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
/**
 * AgentTrendsSection — per-AI-agent activity trends for the Agent Registry detail
 * panel (Request / Error / Latency p95 / Cost), styled like the Infra Agent
 * "Resource Usage Trends": one TfoSectionCard with a 2×2 grid of TfoChartPanel@240.
 * Scoped to the agent's slug (backend `agent_slug` attribution). Honest empty when
 * the agent has no attributed AI activity yet.
 */
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoSectionCard } from "@/platform";
import TfoChartPanel from "@/platform/components/charts/TfoChartPanel.vue";
import { useAiObsAgentTrends } from "../useAiObsAgentTrends";

const props = defineProps<{ slug: string | null | undefined }>();

const { t } = useI18n();
const collapsed = ref(false);

const { loading, requestOption, errorOption, latencyOption, costOption } =
  useAiObsAgentTrends(() => props.slug);
</script>

<template>
  <TfoSectionCard
    :title="t('aiObsAgents.trends.title')"
    icon="carbon:chart-line"
    v-model:collapsed="collapsed"
  >
    <div class="grid grid--2">
      <TfoChartPanel
        widget-id="LLM10040"
        signal="metrics"
        icon="carbon:send"
        unit="count"
        :title="t('aiObsAgents.trends.requests')"
        :subtitle="t('aiObsAgents.trends.requestsSub')"
        :description="t('aiObsAgents.trends.requestsDesc')"
        :option="requestOption"
        :loading="loading"
        :height="CHART_HEIGHT_MINI"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="LLM10041"
        signal="metrics"
        icon="carbon:warning-alt"
        unit="count"
        :title="t('aiObsAgents.trends.errors')"
        :subtitle="t('aiObsAgents.trends.errorsSub')"
        :description="t('aiObsAgents.trends.errorsDesc')"
        :option="errorOption"
        :loading="loading"
        :height="CHART_HEIGHT_MINI"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="LLM10042"
        signal="metrics"
        icon="carbon:time"
        unit="ms"
        :title="t('aiObsAgents.trends.latency')"
        :subtitle="t('aiObsAgents.trends.latencySub')"
        :description="t('aiObsAgents.trends.latencyDesc')"
        :option="latencyOption"
        :loading="loading"
        :height="CHART_HEIGHT_MINI"
        show-query-bar
        :query-collapsed="true"
      />
      <TfoChartPanel
        widget-id="LLM10043"
        signal="metrics"
        icon="carbon:currency-dollar"
        unit="USD"
        :title="t('aiObsAgents.trends.cost')"
        :subtitle="t('aiObsAgents.trends.costSub')"
        :description="t('aiObsAgents.trends.costDesc')"
        :option="costOption"
        :loading="loading"
        :height="CHART_HEIGHT_MINI"
        show-query-bar
        :query-collapsed="true"
      />
    </div>
  </TfoSectionCard>
</template>
