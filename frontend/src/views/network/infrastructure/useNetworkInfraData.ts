import { onMounted, onUnmounted, ref, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useAppStore } from "@/store";
import {
  getProbeTree,
  getHealthMap,
  listDevices,
  listSensorTypes,
  type NicProbe,
  type NicHealthDevice,
  type NicHealthSummary,
  type NicDevice,
  type NicSensorType,
} from "@/api/network-infrastructure";
import type { HealthGridTile } from "@/platform";
import type { TreeNavNode } from "@/platform";

const EMPTY_SUMMARY: NicHealthSummary = {
  total: 0,
  up: 0,
  degraded: 0,
  down: 0,
  unknown: 0,
  healthPct: 0,
};

/**
 * Owns ALL Network Infrastructure Console state: the 8 KPI stat values, the
 * PRTG health grid, the probe tree, the device inventory, and the sensor
 * library — plus the fetch + auto-refresh lifecycle. `index.vue` is a thin
 * orchestrator over this composable.
 */
export function useNetworkInfraData() {
  const { t } = useI18n();
  const appStore = useAppStore();

  const loading = ref(true);
  const probes = ref<NicProbe[]>([]);
  const healthSummary = ref<NicHealthSummary>({ ...EMPTY_SUMMARY });
  const healthDevices = ref<NicHealthDevice[]>([]);
  const devices = ref<NicDevice[]>([]);
  const deviceTotal = ref(0);
  const sensorTypes = ref<NicSensorType[]>([]);

  // ── Device Inventory filters (TFO Filter) ──────────────────────────────────
  const filterStatus = ref<string[]>([]);
  const filterType = ref<string[]>([]);
  const filterVendor = ref<string[]>([]);

  const toOpts = (vals: string[]) =>
    [...new Set(vals.filter(Boolean))].sort().map((v) => ({ label: v, value: v }));
  const statusOptions = computed(() => toOpts(devices.value.map((d) => d.status)));
  const typeOptions = computed(() => toOpts(devices.value.map((d) => d.deviceType)));
  const vendorOptions = computed(() => toOpts(devices.value.map((d) => d.vendor)));

  const filteredDevices = computed(() =>
    devices.value.filter(
      (d) =>
        (!filterStatus.value.length || filterStatus.value.includes(d.status)) &&
        (!filterType.value.length || filterType.value.includes(d.deviceType)) &&
        (!filterVendor.value.length || filterVendor.value.includes(d.vendor)),
    ),
  );

  function resetDeviceFilters() {
    filterStatus.value = [];
    filterType.value = [];
    filterVendor.value = [];
  }

  let timer: ReturnType<typeof setInterval> | null = null;

  // ── Derived counts (real data with non-empty fallback) ─────────────────────
  const groupCount = computed(() =>
    probes.value.reduce((acc, p) => acc + p.groups.length, 0),
  );
  const sensorCount = computed(() =>
    probes.value.reduce(
      (acc, p) =>
        acc +
        p.groups.reduce(
          (gAcc, g) => gAcc + g.devices.reduce((dAcc, d) => dAcc + d.sensorCount, 0),
          0,
        ),
      0,
    ),
  );

  // Prefer the health-map summary; fall back to derived tree counts so the row
  // is never blank in live mode.
  const totalDevices = computed(
    () => healthSummary.value.total || healthDevices.value.length || deviceTotal.value,
  );
  const upCount = computed(
    () =>
      healthSummary.value.up ||
      healthDevices.value.filter((d) => d.status === "up").length,
  );
  const degradedCount = computed(
    () =>
      healthSummary.value.degraded ||
      healthDevices.value.filter((d) => d.status === "degraded").length,
  );
  const downCount = computed(
    () =>
      healthSummary.value.down ||
      healthDevices.value.filter((d) => d.status === "down").length,
  );
  const unknownCount = computed(
    () =>
      healthSummary.value.unknown ||
      healthDevices.value.filter((d) => d.status === "unknown").length,
  );

  // ── 8 stat cards (Total, Up, Degraded, Down, Unknown, Probes, Groups, Sensors)
  const statCards = computed(() => [
    {
      title: t("network.infrastructure.stats.totalDevices"),
      value: totalDevices.value,
      icon: "carbon:router",
      accent: "primary" as const,
    },
    {
      title: t("network.infrastructure.stats.up"),
      value: upCount.value,
      icon: "carbon:checkmark-outline",
      accent: "success" as const,
      valueColor: "#22c55e",
    },
    {
      title: t("network.infrastructure.stats.degraded"),
      value: degradedCount.value,
      icon: "carbon:warning-alt",
      accent: "warning" as const,
      valueColor: "#f59e0b",
    },
    {
      title: t("network.infrastructure.stats.down"),
      value: downCount.value,
      icon: "carbon:error-outline",
      accent: "error" as const,
      valueColor: "#ef4444",
    },
    {
      title: t("network.infrastructure.stats.unknown"),
      value: unknownCount.value,
      icon: "carbon:unknown",
      accent: "default" as const,
      valueColor: "#94a3b8",
    },
    {
      title: t("network.infrastructure.stats.probes"),
      value: probes.value.length,
      icon: "carbon:satellite-radar",
      accent: "info" as const,
    },
    {
      title: t("network.infrastructure.stats.groups"),
      value: groupCount.value,
      icon: "carbon:folder",
      accent: "info" as const,
    },
    {
      title: t("network.infrastructure.stats.sensors"),
      value: sensorCount.value,
      icon: "carbon:meter",
      accent: "primary" as const,
    },
  ]);

  // ── Health grid tiles ──────────────────────────────────────────────────────
  const healthTiles = computed<HealthGridTile[]>(() =>
    healthDevices.value.map((d) => ({
      id: d.id,
      name: d.name,
      ip: d.ip,
      status: d.status,
      uptimePct: d.uptimePct,
      activeAlerts: d.activeAlerts,
      subtitle: d.deviceType,
    })),
  );

  const healthPct = computed(() => healthSummary.value.healthPct);

  // ── Probe tree nodes ───────────────────────────────────────────────────────
  const treeNodes = computed<TreeNavNode[]>(() =>
    probes.value.map((p) => ({
      id: p.id,
      label: p.name,
      status: p.status,
      icon: "carbon:satellite-radar",
      count: p.groups.length,
      children: p.groups.map((g) => ({
        id: g.id,
        label: g.name,
        status: g.status,
        icon: "carbon:folder",
        count: g.deviceCount,
        children: g.devices.map((d) => ({
          id: d.id,
          label: d.name,
          status: d.status,
          icon: "carbon:router",
          caption: d.ip,
          count: d.sensorCount,
        })),
      })),
    })),
  );

  const defaultExpanded = computed(() => probes.value.map((p) => p.id));

  // ── Sensor library grouped by category ─────────────────────────────────────
  const sensorGroups = computed(() => {
    const map = new Map<string, NicSensorType[]>();
    for (const s of sensorTypes.value) {
      const list = map.get(s.category) ?? [];
      list.push(s);
      map.set(s.category, list);
    }
    return Array.from(map.entries()).map(([category, sensors]) => ({
      category,
      sensors,
    }));
  });

  // ── Fetch ──────────────────────────────────────────────────────────────────
  async function loadAll() {
    loading.value = true;
    try {
      const [tree, health, devs, sensors] = await Promise.all([
        getProbeTree(),
        getHealthMap(),
        listDevices({ limit: 200 }),
        listSensorTypes(),
      ]);
      probes.value = tree.probes;
      healthSummary.value = health.summary;
      healthDevices.value = health.devices;
      devices.value = devs.items;
      deviceTotal.value = devs.total;
      sensorTypes.value = sensors.items;
    } finally {
      loading.value = false;
    }
  }

  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void loadAll(), appStore.refreshInterval);
    }
  }

  onMounted(() => {
    void loadAll();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });

  watch(() => appStore.refreshInterval, () => startTimer());

  return {
    t,
    loading,
    statCards,
    healthTiles,
    healthPct,
    treeNodes,
    defaultExpanded,
    devices,
    deviceTotal,
    filteredDevices,
    filterStatus,
    filterType,
    filterVendor,
    statusOptions,
    typeOptions,
    vendorOptions,
    resetDeviceFilters,
    sensorGroups,
    refresh: loadAll,
  };
}
