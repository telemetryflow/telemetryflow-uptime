<script setup lang="ts">
import { ref, computed, h, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { useRouter, useRoute } from "vue-router";
import { NTag, NTabs, NTabPane } from "naive-ui";
import {
  TfoPageHeader,
  TfoCard,
  TfoIcon,
  TfoEmptyState,
  TfoSpinner,
  TfoStatCard,
  TfoDataTable,
  TfoTableActions,
  TfoKeyValueColor,
  TfoButton,
  timeCell,
} from "@/platform";
import type { ColorKeyValueRow } from "@/platform";
import type { TfoDataTableColumns } from "@/platform/components/tables/TfoDataTable.vue";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import {
  getDevice,
  getInterfaces,
  getTraps,
  type NetworkDevice,
  type NetworkInterface,
  type NetworkTrap,
} from "@/api/network-monitoring";

const { t }    = useI18n();
const router   = useRouter();
const route    = useRoute();
const deviceId = computed(() => String(route.params.deviceId));
const activeTab = ref("overview");

const loading    = ref(false);
const device     = ref<NetworkDevice | null>(null);
const interfaces = ref<NetworkInterface[]>([]);
const traps      = ref<NetworkTrap[]>([]);

const statCards = useStatPanelsFromRegistry(
  ["NWM20007", "NWM20006", "NWM20001", "NWM20005"],
  {
    NWM20007: computed(() => device.value ? `${device.value.interfaceCount - device.value.interfacesDown}/${device.value.interfaceCount}` : "—"),
    NWM20006: computed(() => device.value?.cpu ?? 0),
    NWM20001: computed(() => device.value?.memory ?? 0),
    NWM20005: computed(() => device.value ? `${Math.floor(device.value.uptime / 86400)}d` : "—"),
  },
);

function stType(s: string): "success" | "error" { return s === "up" ? "success" : "error"; }

const deviceInfoRows = computed<ColorKeyValueRow[]>(() => {
  const d = device.value;
  if (!d) return [];
  return [
    { key: t("network.devices.field.host"),        value: d.host, icon: "carbon:ip", iconColor: "#06b6d4", mono: true },
    { key: t("network.devices.field.snmpVersion"), value: d.snmpVersion, icon: "carbon:network-2", iconColor: "#8b5cf6", mono: true },
    { key: t("network.devices.field.site"),        value: d.site, icon: "carbon:location", iconColor: "#14b8a6" },
    { key: t("network.devices.field.osVersion"),   value: d.osVersion, icon: "carbon:chip", iconColor: "#0ea5e9", mono: true },
    { key: t("network.devices.field.lastPolled"),  value: d.lastPolled, icon: "carbon:time", iconColor: "#f59e0b", mono: true },
    { key: t("network.devices.field.temperature"), value: `${d.temperature}°C`, icon: "carbon:temperature", iconColor: "#ef4444" },
    { key: t("network.devices.field.uptime"),      value: `${Math.floor(d.uptime / 86400)}d`, icon: "carbon:timer", iconColor: "#22c55e" },
    { key: t("network.devices.field.tags"),        value: d.tags.join(", ") || "—", icon: "carbon:tag", iconColor: "#6366f1" },
  ];
});

const ifColumns = computed<TfoDataTableColumns<NetworkInterface>>(() => [
  { title: "ifIndex", subtitle: t("network.devices.iface.col.ifIndexSub"), key: "ifIndex", width: 110, align: "center" },
  {
    title: t("network.devices.iface.col.nameAlias"), subtitle: t("network.devices.iface.col.nameAliasSub"), key: "name", width: 220,
    render: (row) =>
      h("div", [
        h("div", { style: { fontWeight: 600, fontSize: "12px" } }, row.name),
        h("div", { style: { fontSize: "11px", color: "#94a3b8" } }, row.alias),
      ]),
  },
  { title: t("network.devices.iface.col.type"), subtitle: t("network.devices.iface.col.typeSub"), key: "type", width: 140 },
  {
    title: t("network.devices.iface.col.admin"), subtitle: t("network.devices.iface.col.adminSub"), key: "adminStatus", width: 120,
    render: (row) => h(NTag, { type: stType(row.adminStatus), size: "small", round: true }, () => row.adminStatus),
  },
  {
    title: t("network.devices.iface.col.oper"), subtitle: t("network.devices.iface.col.operSub"), key: "operStatus", width: 120,
    render: (row) => h(NTag, { type: stType(row.operStatus), size: "small", round: true }, () => row.operStatus),
  },
  {
    title: t("network.devices.iface.col.speed"), subtitle: t("network.devices.iface.col.speedSub"), key: "speed", width: 110,
    render: (row) => h("span", row.speed ? `${(row.speed / 1e6).toFixed(0)} Mbps` : "—"),
  },
  {
    title: t("network.devices.iface.col.in"), subtitle: t("network.devices.iface.col.inSub"), key: "bpsIn", width: 110,
    render: (row) => h("span", { style: { color: "#3b82f6" } }, `${(row.bpsIn / 1e6).toFixed(1)} Mbps`),
  },
  {
    title: t("network.devices.iface.col.out"), subtitle: t("network.devices.iface.col.outSub"), key: "bpsOut", width: 110,
    render: (row) => h("span", { style: { color: "#8b5cf6" } }, `${(row.bpsOut / 1e6).toFixed(1)} Mbps`),
  },
  {
    title: t("network.devices.iface.col.util"), subtitle: t("network.devices.iface.col.utilSub"), key: "utilizationPct", width: 120, align: "center",
    render: (row) =>
      h("span", { style: { color: row.utilizationPct > 85 ? "#ef4444" : row.utilizationPct > 70 ? "#f59e0b" : "#10b981", fontWeight: 600 } }, `${row.utilizationPct}%`),
  },
  {
    title: t("network.devices.iface.col.err"), subtitle: t("network.devices.iface.col.errSub"), key: "errorRatePct", width: 130, align: "center",
    render: (row) => h("span", `${row.errorRatePct.toFixed(2)}%`),
  },
  {
    title: t("network.action"), key: "actions", width: 80, align: "center",
    render: (row) =>
      h(TfoTableActions, {
        actions: [{ key: "view", icon: "carbon:magnify", label: t("network.devices.iface.action.detail") }],
        onAction: (key: string) => { if (key === "view") router.push(`/network/devices/${deviceId.value}/interfaces/${row.ifIndex}`); },
      }),
  },
]);

function trapSeverityType(s: string): "error" | "warning" | "info" | "default" {
  if (s === "critical" || s === "major") return "error";
  if (s === "minor" || s === "warning")  return "warning";
  return "info";
}

const trapColumns = computed<TfoDataTableColumns<NetworkTrap>>(() => [
  { title: t("network.devices.trap.col.timestamp"),  subtitle: t("network.devices.trap.col.timestampSub"), key: "timestamp",  width: 170, render: (row) => timeCell(row.timestamp) },
  {
    title: t("network.devices.trap.col.severity"), subtitle: t("network.devices.trap.col.severitySub"), key: "severity", width: 120,
    render: (row) => h(NTag, { type: trapSeverityType(row.severity), size: "small", round: true }, () => row.severity),
  },
  { title: t("network.devices.trap.col.trapName"),   subtitle: t("network.devices.trap.col.trapNameSub"), key: "trapName",      width: 160 },
  { title: "OID",         subtitle: t("network.devices.trap.col.oidSub"), key: "enterpriseOid", width: 200, render: (row) => h("span", { class: "font-mono text-xs" }, row.enterpriseOid) },
  { title: t("network.devices.trap.col.message"),     subtitle: t("network.devices.trap.col.messageSub"), key: "message",       minWidth: 220 },
]);

onMounted(async () => {
  loading.value = true;
  try {
    const [dev, ifaces, trapList] = await Promise.all([
      getDevice(deviceId.value),
      getInterfaces(deviceId.value),
      getTraps(),
    ]);
    device.value     = dev;
    interfaces.value = ifaces;
    traps.value      = trapList.filter((t) => t.deviceId === deviceId.value);
  } catch {
    // surfaces via empty state
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <div class="page">
    <TfoSpinner v-if="loading && !device" :label="t('network.devices.detail.loading')" />

    <template v-else-if="device">
      <TfoPageHeader
        :title="device.name"
        :subtitle="`${device.vendor} ${device.model} · ${device.host}`"
        icon="carbon:computer"
      >
        <template #actions>
          <TfoButton size="sm" variant="ghost" @click="() => router.push('/network/devices')">
            <template #icon-left><TfoIcon icon="carbon:arrow-left" /></template>
            {{ t('network.devices.detail.devicesBtn') }}
          </TfoButton>
          <TfoButton size="sm" variant="secondary" @click="() => router.push(`/network/traps?device=${deviceId}`)">
            <template #icon-left><TfoIcon icon="carbon:list" /></template>
            {{ t('network.devices.detail.trapsBtn') }}
          </TfoButton>
        </template>
      </TfoPageHeader>

      <NTabs v-model:value="activeTab" type="segment" animated>
        <!-- OVERVIEW -->
        <NTabPane name="overview">
          <template #tab>
            <div class="tab-label"><TfoIcon icon="carbon:dashboard" class="tab-icon" /><span>{{ t('network.devices.tabs.overview') }}</span></div>
          </template>

          <div class="grid grid--stats" style="margin-bottom: 16px">
            <TfoStatCard v-for="(c, i) in statCards" :key="i" v-bind="c" />
          </div>

          <TfoKeyValueColor
            :title="t('network.devices.detail.deviceInfo')"
            icon="carbon:information"
            :rows="deviceInfoRows"
          />
        </NTabPane>

        <!-- INTERFACES -->
        <NTabPane name="interfaces">
          <template #tab>
            <div class="tab-label"><TfoIcon icon="carbon:connector" class="tab-icon" /><span>{{ t('network.devices.tabs.interfaces') }}</span></div>
          </template>
          <TfoCard :title="t('network.devices.detail.interfaceInventory')" icon="carbon:connector">
            <TfoSpinner v-if="loading" :label="t('network.devices.detail.loadingInterfaces')" />
            <TfoEmptyState v-else-if="interfaces.length === 0" icon="carbon:connector" :title="t('network.devices.detail.noInterfaces')" :body="t('network.devices.detail.noInterfacesBody')" />
            <TfoDataTable
              v-else
              :columns="ifColumns"
              :data="interfaces"
              :row-key="(row: NetworkInterface) => row.ifIndex"
              :scroll-x="1370"
              size="small"
              show-count
              :count-label="t('network.devices.iface.countLabel')"
              exportable
              export-filename="device-interfaces"
              clickable
              @row-click="(row: NetworkInterface) => router.push(`/network/devices/${deviceId}/interfaces/${row.ifIndex}`)"
            />
          </TfoCard>
        </NTabPane>

        <!-- TRAPS -->
        <NTabPane name="traps">
          <template #tab>
            <div class="tab-label"><TfoIcon icon="carbon:list" class="tab-icon" /><span>{{ t('network.devices.tabs.traps') }}</span></div>
          </template>
          <TfoCard :title="t('network.devices.detail.trapHistory')" icon="carbon:list">
            <TfoSpinner v-if="loading" :label="t('network.devices.detail.loadingTraps')" />
            <TfoEmptyState v-else-if="traps.length === 0" icon="carbon:list" :title="t('network.devices.detail.noTraps')" :body="t('network.devices.detail.noTrapsBody')" />
            <TfoDataTable
              v-else
              :columns="trapColumns"
              :data="traps"
              :row-key="(row: NetworkTrap) => row.id"
              :scroll-x="870"
              size="small"
              show-count
              :count-label="t('network.devices.trap.countLabel')"
              exportable
              export-filename="device-traps"
            />
          </TfoCard>
        </NTabPane>
      </NTabs>
    </template>

    <TfoEmptyState v-else icon="carbon:computer" :title="t('network.devices.detail.notFound')" :body="t('network.devices.detail.notFoundBody')" />
  </div>
</template>
