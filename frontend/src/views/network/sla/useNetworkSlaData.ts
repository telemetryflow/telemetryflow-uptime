import { onMounted, ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import type { SelectOption } from "naive-ui";
import { config } from "@/config";
import {
  listDevices,
  getDeviceSla,
  type NicDeviceSla,
} from "@/api/network-infrastructure";

export interface SlaStatCard {
  title: string;
  value: string | number;
  icon: string;
  accent: "default" | "primary" | "success" | "warning" | "error" | "info";
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Human-readable duration from seconds (e.g. "2d 3h", "45m", "12s"). */
export function formatDuration(totalSeconds: number): string {
  if (!totalSeconds || totalSeconds < 1) return "0s";
  const d = Math.floor(totalSeconds / 86400);
  const h = Math.floor((totalSeconds % 86400) / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = Math.floor(totalSeconds % 60);
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

/**
 * Owns the SLA report state: device options, the device/range/target filter,
 * the computed SLA result, the 4 KPI stat values, and the fetch lifecycle.
 */
export function useNetworkSlaData() {
  const { t } = useI18n();

  const loading = ref(false);
  const deviceOptions = ref<SelectOption[]>([]);
  const sla = ref<NicDeviceSla | null>(null);

  const now = new Date();
  const monthAgo = new Date(now.getTime() - 30 * 86400_000);
  const form = ref<{ deviceId: string | null; from: string; to: string; slaTarget: number }>({
    deviceId: null,
    from: isoDate(monthAgo),
    to: isoDate(now),
    slaTarget: 99.9,
  });

  const canQuery = computed(() => !!form.value.deviceId && !!form.value.from && !!form.value.to);

  const statCards = computed<SlaStatCard[]>(() => {
    const s = sla.value;
    return [
      {
        title: t("network.sla.stats.uptime"),
        value: s ? `${s.uptimePct.toFixed(3)}%` : "—",
        icon: "carbon:meter",
        accent: s ? (s.breached ? "error" : "success") : "default",
      },
      {
        title: t("network.sla.stats.downtime"),
        value: s ? formatDuration(s.downtimeSeconds) : "—",
        icon: "carbon:time",
        accent: s && s.downtimeSeconds > 0 ? "warning" : "default",
      },
      {
        title: t("network.sla.stats.incidents"),
        value: s ? s.incidentCount : "—",
        icon: "carbon:warning-alt",
        accent: s && s.incidentCount > 0 ? "warning" : "default",
      },
      {
        title: t("network.sla.stats.mttr"),
        value: s ? formatDuration(s.mttrSeconds) : "—",
        icon: "carbon:restart",
        accent: "info",
      },
    ];
  });

  async function loadDevices() {
    try {
      const res = await listDevices({ limit: 500 });
      deviceOptions.value = res.items.map((d) => ({ label: `${d.name} (${d.ip})`, value: d.id }));
    } catch {
      deviceOptions.value = [];
    }
  }

  async function loadSla() {
    if (!canQuery.value || !form.value.deviceId) return;
    loading.value = true;
    try {
      sla.value = await getDeviceSla(form.value.deviceId, {
        from: new Date(form.value.from).toISOString(),
        to: new Date(form.value.to).toISOString(),
        slaTarget: form.value.slaTarget,
      });
    } catch {
      sla.value = null;
    } finally {
      loading.value = false;
    }
  }

  onMounted(async () => {
    await loadDevices();
    // In mock mode, auto-select the first device and compute so the SLA report
    // opens populated (stats + breakdown) instead of an empty "select a device".
    if (config.useMock && deviceOptions.value.length && !form.value.deviceId) {
      form.value.deviceId = deviceOptions.value[0].value as string;
      await loadSla();
    }
  });

  return { t, loading, deviceOptions, form, sla, statCards, canQuery, loadSla };
}
