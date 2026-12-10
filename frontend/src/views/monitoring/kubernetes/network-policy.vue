<script setup lang="ts">
// Network Policy — Kubernetes NetworkPolicy management.
// Static mock-data page (no backend dependency); demonstrates the TFO
// component standard: stat-panel-first, TfoSectionCard chart groups,
// TfoDataTable with TfoTableHeaderCell + timeCell.
import { computed, h, onMounted, ref, watch } from "vue";
import { storeToRefs } from "pinia";
import { useI18n } from "vue-i18n";
import type { EChartsOption } from "echarts";
import type { DataTableColumns } from "naive-ui";
import { NTag } from "naive-ui";
import {
  TfoPageHeader,
  TfoStatCard,
  TfoSectionCard,
  TfoChartPanel,
  TfoDataTable,
  TfoTableActions,
  TfoTableHeaderCell,
  TfoSelect,
  TfoIcon,
} from "@/platform";
import { useKubernetesStore } from "@/store";
import { getNetworkPolicies } from "@/api/kubernetes-state";
import K8sFilterSection from "./shared/K8sFilterSection.vue";
import { NetworkPolicyDetailDrawer } from "./network-policy-components";
import type { NetworkPolicyRow } from "./network-policy-components";

const { t } = useI18n();
const k8sStore = useKubernetesStore();

// Active cluster owned by the shared store; policies fetched from the real
// backend (agent resource-collector populated table).
const { selectedClusterId } = storeToRefs(k8sStore);
const policyData = ref<NetworkPolicyRow[]>([]);
const loading = ref(false);

async function loadPolicies(): Promise<void> {
  if (!selectedClusterId.value) return;
  loading.value = true;
  try {
    const items = await getNetworkPolicies(selectedClusterId.value);
    policyData.value = items.map((p) => ({
      id: p.id,
      name: p.name,
      namespace: p.namespace,
      podSelector: p.podSelector,
      policyTypes: p.policyTypes,
      ingressRules: p.ingressRules,
      egressRules: p.egressRules,
      status: p.status,
    }));
  } finally {
    loading.value = false;
  }
}

watch(selectedClusterId, () => void loadPolicies());
onMounted(async () => {
  if (!selectedClusterId.value) await k8sStore.loadClusters();
  else void loadPolicies();
});

// ── Chart data (derived from the real policy rows) ──────────────────────────
// SERIES_COLORS palette values (blue/green/amber/red) — kept inline to stay
// type-safe without pulling the whole palette into a view.
const COLOR_ACTIVE = "#22c55e"; // green
const COLOR_INACTIVE = "#ef4444"; // red
const COLOR_INGRESS = "#3b82f6"; // blue
const COLOR_EGRESS = "#f59e0b"; // amber
const COLOR_BOTH = "#8b5cf6"; // purple

// Active vs inactive policy counts grouped by namespace — surfaces which
// namespaces have unenforced (inactive) policies = protection gaps.
const namespaceEnforcement = computed(() => {
  const map = new Map<string, { active: number; inactive: number }>();
  for (const p of policyData.value) {
    const bucket = map.get(p.namespace) ?? { active: 0, inactive: 0 };
    if (p.status === "active") bucket.active += 1;
    else bucket.inactive += 1;
    map.set(p.namespace, bucket);
  }
  return Array.from(map.entries());
});

// Chart A (K8S10310): stacked bar — active vs inactive policies per namespace.
const coverageByNamespace = computed<EChartsOption>(() => ({
  xAxis: {
    type: "category",
    data: namespaceEnforcement.value.map(([ns]) => ns),
  },
  yAxis: { type: "value", minInterval: 1 },
  tooltip: { trigger: "axis" },
  series: [
    {
      name: t("monitoring.kubernetes.networkPolicy.seriesActive"),
      type: "bar",
      stack: "policies",
      data: namespaceEnforcement.value.map(([, v]) => v.active),
      itemStyle: { color: COLOR_ACTIVE },
    },
    {
      name: t("monitoring.kubernetes.networkPolicy.seriesInactive"),
      type: "bar",
      stack: "policies",
      data: namespaceEnforcement.value.map(([, v]) => v.inactive),
      itemStyle: { color: COLOR_INACTIVE },
    },
  ],
}));

// Policy composition by traffic direction (ingress-only / egress-only / both).
const policyComposition = computed(() => {
  let ingressOnly = 0;
  let egressOnly = 0;
  let both = 0;
  for (const p of policyData.value) {
    const types = p.policyTypes.toLowerCase();
    const hasIngress = types.includes("ingress");
    const hasEgress = types.includes("egress");
    if (hasIngress && hasEgress) both += 1;
    else if (hasIngress) ingressOnly += 1;
    else if (hasEgress) egressOnly += 1;
  }
  return { ingressOnly, egressOnly, both };
});

// Chart B (K8S10311): bar — policy count by traffic direction controlled.
const compositionOption = computed<EChartsOption>(() => {
  const c = policyComposition.value;
  return {
    xAxis: {
      type: "category",
      data: [
        t("monitoring.kubernetes.networkPolicy.typeIngress"),
        t("monitoring.kubernetes.networkPolicy.typeEgress"),
        t("monitoring.kubernetes.networkPolicy.typeBoth"),
      ],
    },
    yAxis: { type: "value", minInterval: 1 },
    tooltip: { trigger: "axis" },
    series: [
      {
        name: t("monitoring.kubernetes.networkPolicy.seriesPolicies"),
        type: "bar",
        data: [
          { value: c.ingressOnly, itemStyle: { color: COLOR_INGRESS } },
          { value: c.egressOnly, itemStyle: { color: COLOR_EGRESS } },
          { value: c.both, itemStyle: { color: COLOR_BOTH } },
        ],
      },
    ],
  };
});

// ── Filters ─────────────────────────────────────────────────────────────────
// K8sFilterSection drives provider/region/cluster/namespace via the store.
// The page-specific policy-type filter below narrows the mock data further.
const selectedPolicyType = ref<string | null>(null);

const policyTypeOptions = computed(() => [
  { label: t("monitoring.kubernetes.networkPolicy.typeIngress"), value: "ingress" },
  { label: t("monitoring.kubernetes.networkPolicy.typeEgress"), value: "egress" },
  { label: t("monitoring.kubernetes.networkPolicy.typeBoth"), value: "both" },
]);

function matchesPolicyType(types: string, sel: string | null): boolean {
  if (!sel) return true;
  const hasIngress = types.toLowerCase().includes("ingress");
  const hasEgress = types.toLowerCase().includes("egress");
  if (sel === "ingress") return hasIngress && !hasEgress;
  if (sel === "egress") return !hasIngress && hasEgress;
  return hasIngress && hasEgress;
}

const filteredPolicyData = computed(() =>
  policyData.value.filter(
    (p) =>
      (!k8sStore.selectedNamespace || p.namespace === k8sStore.selectedNamespace) &&
      matchesPolicyType(p.policyTypes, selectedPolicyType.value),
  ),
);

function resetFilters() {
  selectedPolicyType.value = null;
  k8sStore.resetAllFilters();
}

// ── Columns ─────────────────────────────────────────────────────────────────

function statusTag(status: NetworkPolicyRow["status"]) {
  switch (status) {
    case "active": return { type: "success" as const, label: t("monitoring.kubernetes.shared.active") };
    case "inactive": return { type: "default" as const, label: t("monitoring.kubernetes.networkPolicy.statusInactive") };
  }
}

const columns = computed<DataTableColumns<NetworkPolicyRow>>(() => [
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.networkPolicy.colName"), caption: t("monitoring.kubernetes.networkPolicy.colNameSub") }),
    key: "name",
    minWidth: 200,
    sorter: "default" as const,
    defaultSortOrder: "ascend" as const,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.shared.colNamespace"), caption: t("monitoring.kubernetes.shared.colNamespaceSub") }),
    key: "namespace",
    width: 150,
    sorter: "default" as const,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.networkPolicy.colPodSelector"), caption: t("monitoring.kubernetes.networkPolicy.colPodSelectorSub") }),
    key: "podSelector",
    width: 180,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.networkPolicy.colPolicyTypes"), caption: t("monitoring.kubernetes.networkPolicy.colPolicyTypesSub") }),
    key: "policyTypes",
    width: 180,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.networkPolicy.colIngress"), caption: t("monitoring.kubernetes.networkPolicy.colIngressSub") }),
    key: "ingressRules",
    width: 130,
    align: "center" as const,
    sorter: (a: NetworkPolicyRow, b: NetworkPolicyRow) => a.ingressRules - b.ingressRules,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.networkPolicy.colEgress"), caption: t("monitoring.kubernetes.networkPolicy.colEgressSub") }),
    key: "egressRules",
    width: 130,
    align: "center" as const,
    sorter: (a: NetworkPolicyRow, b: NetworkPolicyRow) => a.egressRules - b.egressRules,
  },
  {
    title: () => h(TfoTableHeaderCell, { label: t("monitoring.kubernetes.shared.colStatus"), caption: t("monitoring.kubernetes.networkPolicy.colStatusSub") }),
    key: "status",
    width: 120,
    align: "center" as const,
    render: (row: NetworkPolicyRow) => {
      const s = statusTag(row.status);
      return h(NTag, { type: s.type, size: "small", bordered: false }, () => s.label);
    },
  },
  {
    title: t("monitoring.kubernetes.shared.actions"),
    key: "actions",
    width: 80,
    align: "center" as const,
    fixed: "right" as const,
    render: (row: NetworkPolicyRow) =>
      h(TfoTableActions, {
        actions: [{ key: "view", icon: "magnify", label: t("monitoring.kubernetes.shared.viewDetails") }],
        onAction: () => openPolicyDetail(row),
      }),
  },
]);

const pagination = { pageSize: 20, showSizePicker: true, pageSizes: [10, 20, 50] };

// ── Detail drawer ─────────────────────────────────────────────────────────────

const showDetailDrawer = ref(false);
const selectedPolicy = ref<NetworkPolicyRow | null>(null);

function openPolicyDetail(row: NetworkPolicyRow) {
  selectedPolicy.value = row;
  showDetailDrawer.value = true;
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('monitoring.kubernetes.networkPolicy.title')"
      :subtitle="t('monitoring.kubernetes.networkPolicy.subtitle')"
      icon="carbon:rule"
    />

    <div class="grid grid--stats">
      <TfoStatCard :label="t('monitoring.kubernetes.networkPolicy.statTotal')" :value="filteredPolicyData.length" icon="carbon:rule" accent="primary" />
      <TfoStatCard :label="t('monitoring.kubernetes.networkPolicy.statDenyAll')" :value="filteredPolicyData.filter((p) => p.name.includes('deny')).length" icon="carbon:block" accent="error" />
      <TfoStatCard :label="t('monitoring.kubernetes.networkPolicy.statAllowAll')" :value="filteredPolicyData.filter((p) => p.name.includes('allow-all')).length" icon="carbon:unlocked" accent="warning" />
      <TfoStatCard :label="t('monitoring.kubernetes.networkPolicy.statNamespaceScoped')" :value="filteredPolicyData.filter((p) => p.podSelector === 'app: *').length" icon="carbon:folder" accent="info" />
    </div>

    <!-- Shared multi-tenant filter — provider/region/cluster/namespace -->
    <K8sFilterSection
      :fields="['provider', 'region', 'cluster', 'namespace']"
      :filtered-count="filteredPolicyData.length"
      :total-count="policyData.length"
      @apply="() => {}"
      @reset="resetFilters"
    >
      <template #extra>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:rule" />
            {{ t('monitoring.kubernetes.networkPolicy.colPolicyTypes') }}
          </label>
          <TfoSelect
            v-model:value="selectedPolicyType"
            :options="policyTypeOptions"
            :placeholder="t('monitoring.kubernetes.networkPolicy.allTypes')"
            size="small"
            class="filter-select"
            clearable
            filterable
          />
        </div>
      </template>
    </K8sFilterSection>

    <TfoSectionCard
      :title="t('monitoring.kubernetes.networkPolicy.chartsSection')"
      icon="carbon:chart-bar"
    >
      <div class="grid grid--2">
        <TfoChartPanel
          widget-id="K8S10310"
          signal="metrics"
          icon="carbon:rule"
          unit="count"
          chart-type="bar"
          :title="t('monitoring.kubernetes.networkPolicy.coverageByNamespace')"
          :subtitle="t('monitoring.kubernetes.networkPolicy.coverageByNamespaceSub')"
          :description="t('monitoring.kubernetes.networkPolicy.coverageByNamespaceDesc')"
          :option="coverageByNamespace"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="K8S10311"
          signal="metrics"
          icon="carbon:flow"
          unit="count"
          chart-type="bar"
          :title="t('monitoring.kubernetes.networkPolicy.compositionTitle')"
          :subtitle="t('monitoring.kubernetes.networkPolicy.compositionSub')"
          :description="t('monitoring.kubernetes.networkPolicy.compositionDesc')"
          :option="compositionOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
      </div>
    </TfoSectionCard>

    <TfoDataTable
      :title="t('monitoring.kubernetes.networkPolicy.tableTitle')"
      icon="carbon:rule"
      :columns="columns"
      :data="filteredPolicyData"
      :scroll-x="1070"
      :pagination="pagination"
      :row-key="(row: NetworkPolicyRow) => row.id"
      searchable
      :search-keys="['name', 'namespace', 'podSelector']"
      show-count
      :count-label="t('common.items')"
      exportable
      export-filename="k8s-network-policy"
    />

    <NetworkPolicyDetailDrawer
      v-model:show="showDetailDrawer"
      :selected-policy="selectedPolicy"
    />
  </div>
</template>
