<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoChart } from "@/platform";
import { use } from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { SankeyChart } from "echarts/charts";
import {
  TooltipComponent,
  TitleComponent,
  LegendComponent,
} from "echarts/components";
import type { ComposeOption } from "echarts/core";
import type { SankeySeriesOption } from "echarts/charts";
import type {
  TooltipComponentOption,
  TitleComponentOption,
} from "echarts/components";
import type { EChartsOption } from "echarts";
import { useAppStore } from "@/store";
import type { CostDataPoint } from "@/types/ai-intelligence";

use([
  CanvasRenderer,
  SankeyChart,
  TooltipComponent,
  TitleComponent,
  LegendComponent,
]);

type ECOption = ComposeOption<
  SankeySeriesOption | TooltipComponentOption | TitleComponentOption
>;

const props = withDefaults(
  defineProps<{
    data: CostDataPoint[];
    height?: number;
  }>(),
  {
    height: 360,
  },
);

const appStore = useAppStore();
const { t } = useI18n();
const isDark = computed(() => appStore.theme === "dark");

interface SankeyNode {
  name: string;
  itemStyle?: { color: string };
  depth: number;
}

interface SankeyLink {
  source: string;
  target: string;
  value: number;
}

const PROVIDER_COLORS: Record<string, string> = {
  aws: "#FF9900",
  gcp: "#4285F4",
  azure: "#0089D6",
  alibaba: "#FF6A00",
  huawei: "#CF0A2C",
  digitalocean: "#0080FF",
};

const CATEGORY_COLORS: Record<string, string> = {
  compute: "#8B5CF6",
  storage: "#06B6D4",
  database: "#10B981",
  network: "#F59E0B",
  analytics: "#EF4444",
  security: "#EC4899",
  other: "#6B7280",
};

const FALLBACK_PALETTE = [
  "#6366F1",
  "#14B8A6",
  "#F97316",
  "#84CC16",
  "#A855F7",
  "#EAB308",
  "#0EA5E9",
];

function colorForDepth(name: string, depth: number, fallbackIndex: number): string {
  if (depth === 1) {
    return PROVIDER_COLORS[name.toLowerCase()] ?? FALLBACK_PALETTE[fallbackIndex % FALLBACK_PALETTE.length];
  }
  if (depth === 2) {
    return CATEGORY_COLORS[name.toLowerCase()] ?? FALLBACK_PALETTE[fallbackIndex % FALLBACK_PALETTE.length];
  }
  return FALLBACK_PALETTE[fallbackIndex % FALLBACK_PALETTE.length];
}

const chartData = computed(() => {
  const points = props.data;
  if (!points.length) return { nodes: [] as SankeyNode[], links: [] as SankeyLink[] };

  const nodes = new Map<string, SankeyNode>();
  const links = new Map<string, SankeyLink>();

  const ensureNode = (name: string, depth: number, fallbackIdx: number) => {
    if (!nodes.has(name)) {
      nodes.set(name, {
        name,
        depth,
        itemStyle: { color: colorForDepth(name, depth, fallbackIdx) },
      });
    }
  };

  let fallbackIdx = 0;

  for (const pt of points) {
    const providerLabel = pt.provider.toUpperCase();
    const categoryLabel = pt.serviceCategory
      ? pt.serviceCategory.charAt(0).toUpperCase() + pt.serviceCategory.slice(1)
      : t("aiIntelligence.cost.sankey.other");
    const serviceLabel =
      pt.serviceName || t("aiIntelligence.cost.sankey.unknown");

    ensureNode(providerLabel, 1, fallbackIdx++);
    ensureNode(categoryLabel, 2, fallbackIdx++);
    ensureNode(serviceLabel, 3, fallbackIdx++);

    const link1Key = `__root__→${providerLabel}`;
    const link2Key = `${providerLabel}→${categoryLabel}`;
    const link3Key = `${categoryLabel}→${serviceLabel}`;

    const accLink = (key: string, source: string, target: string) => {
      const existing = links.get(key);
      if (existing) {
        existing.value += pt.totalCostUsd;
      } else {
        links.set(key, { source, target, value: pt.totalCostUsd });
      }
    };

    accLink(link1Key, "__root__", providerLabel);
    accLink(link2Key, providerLabel, categoryLabel);
    accLink(link3Key, categoryLabel, serviceLabel);
  }

  const rootLabel = t("aiIntelligence.cost.sankey.totalCloudCost");
  const rootNode: SankeyNode = {
    name: rootLabel,
    depth: 0,
    itemStyle: { color: isDark.value ? "#E5E7EB" : "#374151" },
  };

  const rootLinks: SankeyLink[] = [];
  for (const link of links.values()) {
    if (link.source === "__root__") {
      rootLinks.push({ ...link, source: rootLabel });
    }
  }

  const otherLinks = [...links.values()].filter((l) => l.source !== "__root__");

  return {
    nodes: [rootNode, ...nodes.values()],
    links: [...rootLinks, ...otherLinks],
  };
});

const isEmpty = computed(() => chartData.value.nodes.length <= 1);

const option = computed<EChartsOption>(() => {
  const { nodes, links } = chartData.value;
  const labelColor = isDark.value ? "#E5E7EB" : "#1F2937";
  const lineColor = isDark.value ? "#374151" : "#E5E7EB";

  return {
    backgroundColor: "transparent",
    // Sankey has no time axis — suppress TfoChart's default zoom slider + legend.
    dataZoom: [],
    legend: { show: false },
    tooltip: {
      trigger: "item",
      triggerOn: "mousemove",
      formatter: (params: any) => {
        if (params.dataType === "edge") {
          return `${params.data.source} → ${params.data.target}<br/><b>$${Number(params.data.value).toFixed(2)}</b>`;
        }
        if (params.dataType === "node") {
          return `<b>${params.data.name}</b>`;
        }
        return params.name;
      },
    },
    series: [
      {
        name: t("aiIntelligence.cost.sankey.seriesName"),
        type: "sankey",
        data: nodes,
        links: links,
        orient: "horizontal",
        left: 16,
        right: 120,
        top: 16,
        bottom: 16,
        nodeWidth: 20,
        nodeGap: 8,
        nodeAlign: "justify",
        layoutIterations: 32,
        lineStyle: {
          color: "gradient",
          curveness: 0.5,
          opacity: 0.4,
        },
        emphasis: {
          focus: "adjacency",
          lineStyle: {
            opacity: 0.8,
          },
        },
        label: {
          position: "right",
          color: labelColor,
          fontSize: 11,
          fontWeight: 500,
          formatter: (params: any) => {
            if (params.data.depth === 0) return `{title|${params.data.name}}`;
            return `${params.data.name}`;
          },
          rich: {
            title: {
              fontSize: 13,
              fontWeight: 700,
              color: labelColor,
            },
          },
        },
        textStyle: {
          color: labelColor,
        },
        animationDuration: 800,
        animationEasing: "cubicOut",
      },
    ],
  };
});
</script>

<template>
  <div>
    <TfoChart
      v-if="!isEmpty"
      :option="option"
      :height="height"
      :show-query-bar="false"
      :show-time-badge="false"
    />
    <div
      v-else
      style="display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;color:var(--n-text-color-3,#999);padding:40px;text-align:center"
    >
      <svg
        style="width:48px;height:48px;opacity:0.4"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="1.5"
      >
        <path
          stroke-linecap="round"
          stroke-linejoin="round"
          d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 0 1 3 19.875v-6.75ZM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V8.625ZM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 0 1-1.125-1.125V4.125Z"
        />
      </svg>
      <p style="font-size:13px;max-width:360px;line-height:1.5;margin:0">
        {{ t('aiIntelligence.cost.sankey.emptyText') }}
      </p>
    </div>
  </div>
</template>
