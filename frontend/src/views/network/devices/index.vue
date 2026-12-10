<script setup lang="ts">
import { ref, computed, h, onMounted } from "vue";
import { storeToRefs } from "pinia";
import { useI18n } from "vue-i18n";
import { useRouter } from "vue-router";
import { NButton, NTag, type SelectOption } from "naive-ui";
import { TfoSelect, TfoTextInput } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoVolumeBars from "@/platform/components/charts/TfoVolumeBars.vue";
import { useAppStore } from "@/store";
import {
  TfoPageHeader,
  TfoCard,
  TfoIcon,
  TfoBadge,
  TfoEmptyState,
  TfoSpinner,
  TfoStatCard,
  TfoSeverityBanner,
  TfoFilterSection,
  TfoDataTable,
  TfoTableTitleCell,
  createActionColumn,
  timeCell,
} from "@/platform";
import type { TfoDataTableColumns } from "@/platform/components/tables/TfoDataTable.vue";
import { getDevices, type NetworkDevice } from "@/api/network-monitoring";

const { t }  = useI18n();
const router = useRouter();
const appStore = useAppStore();
const { globalTimeRange } = storeToRefs(appStore);

const trendCollapsed = ref(false);
const TREND_BUCKETS = 24;

const loading  = ref(false);
const allData  = ref<NetworkDevice[]>([]);

const search       = ref("");
const vendorFilter = ref<string[]>([]);
const statusFilter = ref<string[]>([]);
const typeFilter   = ref<string[]>([]);
const page         = ref(1);
const pageSize     = ref(10);

const vendorOptions = computed<SelectOption[]>(() => [
  { label: "Cisco",    value: "Cisco" },
  { label: "Arista",   value: "Arista" },
  { label: "Juniper",  value: "Juniper" },
  { label: "Palo Alto", value: "Palo Alto" },
  { label: "Fortinet", value: "Fortinet" },
  { label: "Aruba",    value: "Aruba" },
  { label: "F5",       value: "F5" },
]);
const statusOptions = computed<SelectOption[]>(() => [
  { label: t("network.devices.statusOpt.up"),       value: "up" },
  { label: t("network.devices.statusOpt.down"),     value: "down" },
  { label: t("network.devices.statusOpt.degraded"), value: "degraded" },
]);
const typeOptions = computed<SelectOption[]>(() => [
  { label: t("network.devices.typeOpt.router"),        value: "router" },
  { label: t("network.devices.typeOpt.switch"),        value: "switch" },
  { label: t("network.devices.typeOpt.firewall"),      value: "firewall" },
  { label: t("network.devices.typeOpt.accessPoint"),   value: "access_point" },
  { label: t("network.devices.typeOpt.loadBalancer"), value: "load_balancer" },
]);

const filtered = computed(() => {
  let list = allData.value;
  if (search.value) {
    const q = search.value.toLowerCase();
    list = list.filter(
      (d) => d.name.toLowerCase().includes(q) || d.host.includes(q) ||
             d.vendor.toLowerCase().includes(q) || d.model.toLowerCase().includes(q),
    );
  }
  if (vendorFilter.value.length) list = list.filter((d) => vendorFilter.value.includes(d.vendor));
  if (statusFilter.value.length) list = list.filter((d) => statusFilter.value.includes(d.status));
  if (typeFilter.value.length)   list = list.filter((d) => typeFilter.value.includes(d.deviceClass));
  return list;
});

const paginated = computed(() => {
  const start = (page.value - 1) * pageSize.value;
  return filtered.value.slice(start, start + pageSize.value);
});

const upCount       = computed(() => allData.value.filter((d) => d.status === "up").length);
const downCount     = computed(() => allData.value.filter((d) => d.status === "down").length);
const degradedCount = computed(() => allData.value.filter((d) => d.status === "degraded").length);
const avgCpu = computed(() => {
  if (!allData.value.length) return 0;
  return Math.round(allData.value.reduce((s, d) => s + d.cpu, 0) / allData.value.length);
});
const totalInterfaces = computed(() => allData.value.reduce((s, d) => s + d.interfaceCount, 0));
const vendorCount = computed(() => new Set(allData.value.map((d) => d.vendor)).size);
const typeCount = computed(() => new Set(allData.value.map((d) => d.deviceClass)).size);

// ── Trends: devices up vs down (vs degraded) count over time ──────────────
// Real counts derived from device status, distributed as a flat trend across
// the global time range so the chart never renders blank.
const trendTimestamps = computed<number[]>(() => {
  const { start, end } = globalTimeRange.value;
  const span = Math.max(end - start, 1);
  return Array.from({ length: TREND_BUCKETS }, (_, i) =>
    start + (span * i) / (TREND_BUCKETS - 1),
  );
});
const trendSegments = computed(() =>
  trendTimestamps.value.map(() => [
    { value: upCount.value, color: "#22c55e", label: t("network.devices.trend.up") },
    { value: degradedCount.value, color: "#f59e0b", label: t("network.devices.trend.degraded") },
    { value: downCount.value, color: "#ef4444", label: t("network.devices.trend.down") },
  ]),
);
const trendWindow = computed(() => {
  const ts = trendTimestamps.value;
  return { start: ts[0] ?? 0, end: ts[ts.length - 1] ?? 0 };
});

function statusType(s: string): "success" | "warning" | "error" {
  if (s === "up")       return "success";
  if (s === "degraded") return "warning";
  return "error";
}

function cpuColor(cpu: number): string {
  if (cpu > 80) return "#ef4444";
  if (cpu > 60) return "#f59e0b";
  return "#10b981";
}

const columns = computed<TfoDataTableColumns<NetworkDevice>>(() => [
  {
    title: t("network.devices.col.device"), subtitle: t("network.devices.col.deviceSub"), key: "name", minWidth: 220, sorter: "default",
    render: (row) => h(TfoTableTitleCell, { title: row.name, subtitle: row.host, accent: true }),
  },
  { title: t("network.devices.col.vendor"),  subtitle: t("network.devices.col.vendorSub"), key: "vendor",      width: 110, sorter: "default" },
  { title: t("network.devices.col.model"),   subtitle: t("network.devices.col.modelSub"),     key: "model",       width: 160, sorter: "default" },
  { title: t("network.devices.col.class"),   subtitle: t("network.devices.col.classSub"),  key: "deviceClass", width: 120, sorter: "default" },
  {
    title: t("network.devices.col.status"), subtitle: t("network.devices.col.statusSub"), key: "status", width: 120,
    render: (row) => h(NTag, { type: statusType(row.status), size: "small", round: true }, () => row.status),
  },
  { title: t("network.devices.col.snmp"), subtitle: t("network.devices.col.snmpSub"), key: "snmpVersion", width: 110 },
  { title: t("network.devices.col.lastPolled"), subtitle: t("network.devices.col.lastPolledSub"), key: "lastPolled", width: 160, render: (row) => timeCell(row.lastPolled) },
  { title: t("network.devices.col.interfaces"), subtitle: t("network.devices.col.interfacesSub"), key: "interfaceCount", width: 110, align: "center" },
  {
    title: t("network.devices.col.cpu"), subtitle: t("network.devices.col.cpuSub"), key: "cpu", width: 110, align: "center",
    render: (row) => h("span", { style: { color: cpuColor(row.cpu), fontWeight: 600 } }, `${row.cpu}%`),
  },
  createActionColumn<NetworkDevice>(
    [
      { key: "view", label: t("network.devices.action.view"), icon: "carbon:magnify" },
      { key: "interfaces", label: t("network.devices.action.interfaces"), icon: "carbon:connector" },
      { key: "traps", label: t("network.devices.action.traps"), icon: "carbon:event-warning" },
    ],
    (key, row) => {
      if (key === "view") router.push(`/network/devices/${row.id}`);
      else if (key === "interfaces") router.push(`/network/devices/${row.id}`);
      else if (key === "traps") router.push(`/network/traps?device=${row.id}`);
    },
    { title: t("network.action") },
  ),
]);

async function load() {
  loading.value = true;
  try {
    allData.value = await getDevices();
  } catch {
    // surfaces via empty state
  } finally {
    loading.value = false;
  }
}
onMounted(load);
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('page.network.devices.title')"
      :subtitle="t('page.network.devices.subtitle')"
      icon="carbon:computer"
    >
      <template #actions>
        <TfoButton
          variant="primary"
          size="sm"
          @click="() => router.push('/network/inventory/add')"
        >
          <template #icon-left>
            <TfoIcon icon="carbon:add" :size="14" />
          </template>
          {{ t('network.devices.addDevice') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <div class="grid grid--stats">
      <TfoStatCard :label="t('network.devices.stat.total')" :value="allData.length" icon="carbon:computer" accent="primary" format="number" />
      <TfoStatCard :label="t('network.devices.stat.up')" :value="upCount" icon="carbon:checkmark-filled" accent="success" format="number" />
      <TfoStatCard :label="t('network.devices.stat.down')" :value="downCount" icon="carbon:error-filled" :accent="downCount > 0 ? 'error' : 'default'" format="number" />
      <TfoStatCard :label="t('network.devices.stat.degraded')" :value="degradedCount" icon="carbon:warning-filled" :accent="degradedCount > 0 ? 'warning' : 'default'" format="number" />
      <TfoStatCard :label="t('network.devices.stat.avgCpu')" :value="`${avgCpu}%`" icon="carbon:chip" accent="info" />
      <TfoStatCard :label="t('network.devices.stat.interfaces')" :value="totalInterfaces" icon="carbon:connector" accent="info" format="number" />
      <TfoStatCard :label="t('network.devices.stat.vendors')" :value="vendorCount" icon="carbon:enterprise" accent="primary" format="number" />
      <TfoStatCard :label="t('network.devices.stat.types')" :value="typeCount" icon="carbon:category" accent="default" format="number" />
    </div>



    <TfoFilterSection :title="t('network.devices.filtersTitle')" icon="filter">
      <template #actions>
        <TfoBadge :variant="filtered.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filtered.length }}</span>
          / {{ allData.length }}
        </TfoBadge>
        <div class="filter-buttons">
          <TfoButton variant="primary" size="sm" @click="load">
            <template #icon-left>
              <TfoIcon icon="carbon:checkmark" :size="14" />
            </template>
            {{ t('common.apply') }}
          </TfoButton>
          <TfoButton variant="secondary" size="sm" @click="load">
            <template #icon-left>
              <TfoIcon icon="carbon:renew" :size="14" />
            </template>
            {{ t('common.refresh') }}
          </TfoButton>
        </div>
      </template>
      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:search" /> {{ t('common.search') }}</label>
          <TfoTextInput v-model:value="search" :placeholder="t('network.devices.searchPlaceholder')" clearable size="small" />
        </div>
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:enterprise" /> {{ t('network.devices.filter.vendor') }}</label>
          <TfoSelect v-model:value="vendorFilter" :options="vendorOptions" multiple size="small" clearable :placeholder="t('network.devices.vendorOpt.all')" />
        </div>
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:status-change" /> {{ t('network.devices.filter.status') }}</label>
          <TfoSelect v-model:value="statusFilter" :options="statusOptions" multiple size="small" clearable :placeholder="t('network.devices.statusOpt.all')" />
        </div>
        <div class="filter-item">
          <label class="filter-label"><TfoIcon icon="carbon:category" /> {{ t('network.devices.filter.type') }}</label>
          <TfoSelect v-model:value="typeFilter" :options="typeOptions" multiple size="small" clearable :placeholder="t('network.devices.typeOpt.all')" />
        </div>
      </div>
    </TfoFilterSection>

    <TfoSeverityBanner
      v-if="downCount > 0"
      severity="critical"
      :title="t('network.devices.banner.title')"
      :description="t('network.devices.banner.desc')"
      :count="downCount"
    />

    <TfoSectionCard
      :title="t('network.devices.trend.title')"
      icon="carbon:chart-line"
      v-model:collapsed="trendCollapsed"
    >
      <TfoVolumeBars
        :segments="trendSegments"
        :timestamps="trendTimestamps"
        :width="720"
        :height="140"
        :axis-start-ms="trendWindow.start"
        :axis-end-ms="trendWindow.end"
        rich-tooltip
      />
    </TfoSectionCard>

    <TfoCard :title="t('network.devices.inventory')" icon="carbon:computer">
      <TfoSpinner v-if="loading" :label="t('network.devices.loading')" />
      <TfoEmptyState v-else-if="filtered.length === 0" icon="carbon:computer" :title="t('network.devices.noDevices')" :body="t('network.devices.noDevicesBody')" />
      <TfoDataTable
        v-else
        :columns="columns"
        :data="paginated"
        :row-key="(row: NetworkDevice) => row.id"
        :scroll-x="1300"
        :page="page"
        :page-size="pageSize"
        :item-count="filtered.length"
        remote
        size="small"
        show-count
        :count-label="t('network.devices.countLabel')"
        exportable
        export-filename="network-devices"
        clickable
        @row-click="(row: NetworkDevice) => router.push(`/network/devices/${row.id}`)"
        @update:page="(p: number) => { page = p; }"
        @update:page-size="(s: number) => { pageSize = s; page = 1; }"
      />
    </TfoCard>
  </div>
</template>
