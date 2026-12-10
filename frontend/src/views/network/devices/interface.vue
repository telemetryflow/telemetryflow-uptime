<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
import { ref, computed, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter, useRoute } from "vue-router";
import { NButton, NTag } from "naive-ui";
import {
  TfoPageHeader,
  TfoCard,
  TfoIcon,
  TfoEmptyState,
  TfoSpinner,
  TfoStatCard,
  TfoChartPanel,
  TfoKeyValueColor,
} from "@/platform";
import type { ColorKeyValueRow } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import { SERIES_COLORS } from "@/platform/charts/chart-colors";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import { getInterface, type NetworkInterface } from "@/api/network-monitoring";
import type { EChartsOption } from "echarts";

const { t }    = useI18n();
const chartsCollapsed = ref(false);
const router   = useRouter();
const route    = useRoute();
const deviceId = computed(() => String(route.params.deviceId));
const ifIndex  = computed(() => Number(route.params.ifIndex));

const loading = ref(false);
const iface   = ref<NetworkInterface | null>(null);

const statCards = useStatPanelsFromRegistry(
  ["NWM20007", "NWM20006", "NWM20001", "NWM20005"],
  {
    NWM20007: computed(() => iface.value ? `${(iface.value.bpsIn / 1e6).toFixed(1)} Mbps` : "—"),
    NWM20006: computed(() => iface.value ? `${(iface.value.bpsOut / 1e6).toFixed(1)} Mbps` : "—"),
    NWM20001: computed(() => iface.value ? `${iface.value.utilizationPct}%` : "—"),
    NWM20005: computed(() => iface.value ? `${iface.value.errorRatePct.toFixed(3)}%` : "—"),
  },
);

const hours = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, "0")}:00`);

// Real interface values distributed as a flat 24h trend (SNMP polls a single
// point value; a time-series backend would replace the flat fill). Kept
// non-empty so the panels render instead of showing blank charts.
function flatSeries(value: number): number[] {
  return hours.map(() => value);
}
const bpsInMbps    = computed(() => (iface.value ? iface.value.bpsIn / 1e6 : 0));
const bpsOutMbps   = computed(() => (iface.value ? iface.value.bpsOut / 1e6 : 0));
const errorRate    = computed(() => (iface.value ? iface.value.errorRatePct : 0));
const discardRate  = computed(() => (iface.value ? iface.value.discardRatePct : 0));

// Muted axis styling mirroring the AGT10013 "Resource Usage Trends" reference.
const axisLineStyle = { lineStyle: { color: "rgba(148,163,184,0.3)" } };
const splitLineStyle = { lineStyle: { color: "rgba(148,163,184,0.1)" } };
const axisLabelStyle = { color: "#94a3b8", fontSize: 10 };

/**
 * Build a line/area chart option matching the AGT10013 reference (category time
 * axis, circle symbols, per-series brand colors, soft area gradient, series-focus
 * emphasis). Sets NO grid/legend/dataZoom/tooltip — TfoChart injects the standard
 * TFO layout + timezone-aware tooltip and derives the y-axis formatter from `unit`.
 */
function buildIfaceOption(
  series: Array<{ name: string; data: number[]; color?: string }>,
): EChartsOption {
  return {
    xAxis: {
      type: "category",
      data: hours,
      axisLine: axisLineStyle,
      axisLabel: axisLabelStyle,
    },
    yAxis: { type: "value", splitLine: splitLineStyle, axisLabel: axisLabelStyle },
    series: series.map((s, i) => {
      const color = s.color ?? (SERIES_COLORS[i % SERIES_COLORS.length] as string);
      return {
        name: s.name,
        type: "line",
        data: s.data,
        smooth: true,
        showSymbol: true,
        symbol: "circle",
        symbolSize: 5,
        emphasis: { focus: "series", itemStyle: { borderWidth: 2, borderColor: "#fff" } },
        lineStyle: { width: 2, color },
        itemStyle: { color },
        areaStyle: {
          opacity: 0.85,
          color: {
            type: "linear",
            x: 0,
            y: 0,
            x2: 0,
            y2: 1,
            colorStops: [
              { offset: 0, color: `${color}40` },
              { offset: 1, color: `${color}05` },
            ],
          },
        },
      };
    }),
  };
}

const bandwidthOption = computed<EChartsOption>(() =>
  buildIfaceOption([
    { name: t("network.iface.legend.in"), data: flatSeries(bpsInMbps.value), color: "#3b82f6" },
    { name: t("network.iface.legend.out"), data: flatSeries(bpsOutMbps.value), color: "#8b5cf6" },
  ]),
);

const errorsOption = computed<EChartsOption>(() =>
  buildIfaceOption([
    { name: t("network.iface.legend.errors"), data: flatSeries(errorRate.value), color: "#ef4444" },
    { name: t("network.iface.legend.discards"), data: flatSeries(discardRate.value), color: "#f59e0b" },
  ]),
);

const DAYS = computed(() => [
  t("network.iface.day.mon"), t("network.iface.day.tue"), t("network.iface.day.wed"),
  t("network.iface.day.thu"), t("network.iface.day.fri"), t("network.iface.day.sat"),
  t("network.iface.day.sun"),
]);

const ifaceRows = computed<ColorKeyValueRow[]>(() => {
  const i = iface.value;
  if (!i) return [];
  return [
    { key: "ifIndex", value: i.ifIndex, icon: "carbon:hashtag", iconColor: "#94a3b8", mono: true },
    { key: t("network.iface.field.adminStatus"), icon: "carbon:settings", iconColor: "#6366f1", slot: "admin" },
    { key: t("network.iface.field.operStatus"),  icon: "carbon:activity", iconColor: "#22c55e", slot: "oper" },
    { key: t("network.iface.field.speed"), value: i.speed ? `${(i.speed / 1e6).toFixed(0)} Mbps` : "—", icon: "carbon:meter", iconColor: "#0ea5e9" },
    { key: t("network.iface.field.mac"), value: i.macAddress, icon: "carbon:barcode", iconColor: "#8b5cf6", mono: true },
    { key: t("network.iface.field.ip"),  value: i.ipAddress, icon: "carbon:ip", iconColor: "#06b6d4", mono: true },
    { key: t("network.iface.field.alias"), value: i.alias, icon: "carbon:tag", iconColor: "#3b82f6" },
    { key: t("network.iface.field.type"),  value: i.type, icon: "carbon:category", iconColor: "#14b8a6" },
    { key: t("network.iface.field.flapCount"),  value: i.flapCount, icon: "carbon:reset", iconColor: "#f59e0b" },
    { key: t("network.iface.field.lastChange"), value: i.lastChange, icon: "carbon:time", iconColor: "#94a3b8", mono: true },
  ];
});

function ifStatusType(s: string): "success" | "error" { return s === "up" ? "success" : "error"; }

function heatColor(v: number): string {
  if (v >= 90) return "#ef4444";
  if (v >= 75) return "#f59e0b";
  if (v >= 50) return "#10b981";
  if (v >= 25) return "#3b82f6";
  return "#64748b33";
}

onMounted(async () => {
  loading.value = true;
  try {
    iface.value = await getInterface(deviceId.value, ifIndex.value);
  } catch {
    // surfaces via empty state
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="page">
    <TfoSpinner v-if="loading && !iface" :label="t('network.iface.loading')" />

    <template v-else-if="iface">
      <TfoPageHeader
        :title="iface.name"
        :subtitle="`${iface.alias} · ${iface.speed ? (iface.speed / 1e6).toFixed(0) + ' Mbps' : '—'} · Device ${deviceId}`"
        icon="carbon:connector"
      >
        <template #actions>
          <NButton size="small" quaternary @click="() => router.push(`/network/devices/${deviceId}`)">
            <template #icon><TfoIcon icon="carbon:arrow-left" /></template>
            {{ t('network.iface.deviceBtn') }}
          </NButton>
        </template>
      </TfoPageHeader>

      <div class="grid grid--stats" style="margin-bottom: 16px">
        <TfoStatCard v-for="(c, i) in statCards" :key="i" v-bind="c" />
      </div>

      <TfoSectionCard
        :title="t('network.iface.chart.sectionTitle')"
        icon="carbon:analytics"
        v-model:collapsed="chartsCollapsed"
        style="margin-bottom: 16px"
      >
      <div class="grid grid--2">
        <TfoChartPanel
          widget-id="NWM10930"
          signal="metrics"
          :description="t('network.iface.chart.bandwidthSub')"
          :title="t('network.iface.chart.bandwidth')"
          icon="carbon:analytics"
          :subtitle="t('network.iface.chart.bandwidthSub')"
          :option="bandwidthOption"
          :height="CHART_HEIGHT_MINI"
          :loading="loading"
          unit="Mbps"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="NWM10931"
          signal="metrics"
          :description="t('network.iface.chart.errorsSub')"
          :title="t('network.iface.chart.errors')"
          icon="carbon:warning"
          :subtitle="t('network.iface.chart.errorsSub')"
          :option="errorsOption"
          :height="CHART_HEIGHT_MINI"
          :loading="loading"
          unit=""
          show-query-bar
          :query-collapsed="true"
        />
      </div>
      </TfoSectionCard>

      <TfoCard :title="t('network.iface.heatmap')" icon="carbon:heat-map-03" style="margin-bottom: 16px">
        <div style="overflow-x: auto">
          <div style="display: grid; grid-template-columns: 40px repeat(24, 1fr); gap: 3px; min-width: 700px">
            <div />
            <div v-for="h in 24" :key="h" style="text-align:center; font-size:10px; color:#64748b">{{ String(h - 1).padStart(2, '0') }}</div>
            <template v-for="day in DAYS" :key="day">
              <div style="font-size:11px; color:#64748b; display:flex; align-items:center">{{ day }}</div>
              <div
                v-for="h in 24"
                :key="h"
                :title="`${day} ${String(h - 1).padStart(2,'0')}:00`"
                :style="{ background: heatColor(iface.utilizationPct), borderRadius: '3px', height: '20px', cursor: 'default' }"
              />
            </template>
          </div>
          <div style="display:flex; gap:16px; margin-top:10px; font-size:11px; color:#64748b; align-items:center">
            <span>{{ t('network.iface.heat.low') }}</span>
            <div v-for="c in ['#64748b33','#3b82f6','#10b981','#f59e0b','#ef4444']" :key="c" :style="{ width:'20px', height:'12px', background:c, borderRadius:'2px' }" />
            <span>{{ t('network.iface.heat.high') }}</span>
          </div>
        </div>
      </TfoCard>

      <TfoKeyValueColor :title="t('network.iface.details')" icon="carbon:information" :rows="ifaceRows">
        <template #value-admin>
          <NTag :type="ifStatusType(iface.adminStatus)" size="small" round>{{ iface.adminStatus }}</NTag>
        </template>
        <template #value-oper>
          <NTag :type="ifStatusType(iface.operStatus)" size="small" round>{{ iface.operStatus }}</NTag>
        </template>
      </TfoKeyValueColor>
    </template>

    <TfoEmptyState v-else icon="carbon:connector" :title="t('network.iface.notFound')" :body="t('network.iface.notFoundBody')" />
  </div>
</template>
