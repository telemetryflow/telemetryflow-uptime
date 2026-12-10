<script setup lang="ts">
// Traffic in/out timeseries + top errors/discards by interface row.
import { computed, ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChartPanel, TfoTopListCard } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import type { EChartsOption } from "echarts";
import type { OverviewTopItem } from "../useNetworkOverviewData";

const { t } = useI18n();

interface Props {
  trafficOption: EChartsOption;
  errorItems: OverviewTopItem[];
  saturatedItems: OverviewTopItem[];
  loading?: boolean;
}
defineProps<Props>();

const emit = defineEmits<{ "link-click": [device: string] }>();

const collapsed = ref(false);

import type { QueryRow } from "@/platform/components/charts/TfoQueryEditor.vue";

const trafficQueries = computed<QueryRow[]>(() => [
  { label: t("network.overview.traffic.inbound"), color: "#3b82f6", enabled: true, dialect: "tfql", query: "rate(net.if.bytes_in[5m]) | sum by (device)" },
  { label: t("network.overview.traffic.outbound"), color: "#f97316", enabled: true, dialect: "tfql", query: "rate(net.if.bytes_out[5m]) | sum by (device)" },
]);
</script>

<template>
  <TfoSectionCard
    :title="t('network.overview.traffic.sectionTitle')"
    icon="carbon:analytics"
    v-model:collapsed="collapsed"
  >
  <div class="grid grid--2">
    <TfoChartPanel
      :title="t('network.overview.traffic.title')"
      :subtitle="t('network.overview.traffic.subtitle')"
      icon="carbon:analytics"
      widget-id="NWM10001"
      signal="metrics"
      :description="t('network.overview.traffic.description')"
      :option="trafficOption"
      :loading="loading"
      unit="bps"
      show-query-bar
      :query-collapsed="true"
      :queries="trafficQueries"
    />
    <div class="grid">
      <TfoTopListCard
        :title="t('network.overview.traffic.topErrors')"
        icon="carbon:warning-alt"
        :items="errorItems"
        :loading="loading"
        :empty-text="t('network.overview.traffic.noErrors')"
        color="#ef4444"
        @item-click="(item) => emit('link-click', item.label)"
      />
      <TfoTopListCard
        :title="t('network.overview.traffic.mostSaturated')"
        icon="carbon:meter"
        :items="saturatedItems"
        :loading="loading"
        :empty-text="t('network.overview.traffic.noSaturated')"
        @item-click="(item) => emit('link-click', item.label)"
      />
    </div>
  </div>
  </TfoSectionCard>
</template>
