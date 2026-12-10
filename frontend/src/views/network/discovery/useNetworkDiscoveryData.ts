import { onMounted, onUnmounted, ref, computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useMessage } from "naive-ui";
import type { SelectOption } from "naive-ui";
import { useAppStore } from "@/store";
import {
  getProbeTree,
  listDiscoveryJobs,
  listDeviceTemplates,
  createDiscoveryJob,
  type NicDiscoveryJob,
  type NicDeviceTemplate,
  type NicCreateDiscoveryJobPayload,
} from "@/api/network-infrastructure";

export interface DiscoveryStatCard {
  title: string;
  value: string | number;
  icon: string;
  accent: "default" | "primary" | "success" | "warning" | "error" | "info";
}

export type ProbeOption = SelectOption;

/**
 * Owns ALL Network Discovery state: the discovery-job list, device templates,
 * the run-job form, probe options (from the probe tree), the 4 KPI stat values,
 * and the fetch + poll lifecycle. `index.vue` is a thin orchestrator.
 */
export function useNetworkDiscoveryData() {
  const { t } = useI18n();
  const message = useMessage();
  const appStore = useAppStore();

  const loading = ref(true);
  const submitting = ref(false);
  const jobs = ref<NicDiscoveryJob[]>([]);
  const templates = ref<NicDeviceTemplate[]>([]);
  const probeOptions = ref<ProbeOption[]>([]);

  // Run-job form state
  const form = ref<{
    probeId: string | null;
    cidrRange: string;
    protocols: string[];
    autoRegister: boolean;
  }>({ probeId: null, cidrRange: "", protocols: ["snmp_v2c"], autoRegister: false });

  const protocolOptions = computed<SelectOption[]>(() => [
    { label: "SNMP v1", value: "snmp_v1" },
    { label: "SNMP v2c", value: "snmp_v2c" },
    { label: "SNMP v3", value: "snmp_v3" },
    { label: "ICMP", value: "icmp" },
    { label: "ARP", value: "arp" },
    { label: "LLDP", value: "lldp" },
    { label: "CDP", value: "cdp" },
  ]);

  // ── Discovery-jobs filters (TFO Filter) ────────────────────────────────────
  const filterStatus = ref<string[]>([]);
  const filterProtocol = ref<string[]>([]);

  const statusOptions = computed<SelectOption[]>(() =>
    [...new Set(jobs.value.map((j) => j.status).filter(Boolean))]
      .sort()
      .map((v) => ({ label: v, value: v })),
  );

  const filteredJobs = computed(() =>
    jobs.value.filter(
      (j) =>
        (!filterStatus.value.length || filterStatus.value.includes(j.status)) &&
        (!filterProtocol.value.length ||
          filterProtocol.value.some((p) => (j.protocols ?? []).includes(p))),
    ),
  );

  function resetDiscoveryFilters() {
    filterStatus.value = [];
    filterProtocol.value = [];
  }

  const statCards = computed<DiscoveryStatCard[]>(() => {
    const total = jobs.value.length;
    const running = jobs.value.filter((j) => j.status === "running" || j.status === "pending").length;
    const completed = jobs.value.filter((j) => j.status === "completed").length;
    const discovered = jobs.value.reduce((acc, j) => acc + (j.devicesCreated ?? 0), 0);
    return [
      { title: t("network.discovery.stats.totalJobs"), value: total, icon: "carbon:search", accent: "primary" },
      { title: t("network.discovery.stats.running"), value: running, icon: "carbon:in-progress", accent: running > 0 ? "warning" : "default" },
      { title: t("network.discovery.stats.completed"), value: completed, icon: "carbon:checkmark-outline", accent: "success" },
      { title: t("network.discovery.stats.discovered"), value: discovered, icon: "carbon:add-alt", accent: "info" },
    ];
  });

  const canSubmit = computed(
    () => !!form.value.probeId && CIDR_RE.test(form.value.cidrRange) && form.value.protocols.length > 0,
  );

  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void loadJobs(), appStore.refreshInterval);
    }
  }

  async function loadProbes() {
    try {
      const tree = await getProbeTree();
      probeOptions.value = tree.probes.map((p) => ({ label: p.name, value: p.id }));
    } catch {
      probeOptions.value = [];
    }
  }

  async function loadJobs() {
    try {
      const res = await listDiscoveryJobs();
      jobs.value = res.items;
    } catch {
      jobs.value = [];
    }
  }

  async function loadTemplates() {
    try {
      const res = await listDeviceTemplates();
      templates.value = res.items;
    } catch {
      templates.value = [];
    }
  }

  async function refresh() {
    loading.value = true;
    try {
      await Promise.all([loadProbes(), loadJobs(), loadTemplates()]);
    } finally {
      loading.value = false;
    }
  }

  async function runJob() {
    if (!canSubmit.value || !form.value.probeId) return;
    submitting.value = true;
    try {
      const payload: NicCreateDiscoveryJobPayload = {
        probeId: form.value.probeId,
        cidrRange: form.value.cidrRange,
        protocols: form.value.protocols,
        autoRegister: form.value.autoRegister,
      };
      await createDiscoveryJob(payload);
      message.success(t("network.discovery.form.started"));
      form.value.cidrRange = "";
      await loadJobs();
    } catch {
      message.error(t("network.discovery.form.failed"));
    } finally {
      submitting.value = false;
    }
  }

  onMounted(() => {
    void refresh();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });
  watch(() => appStore.refreshInterval, () => startTimer());

  return {
    t,
    loading,
    submitting,
    jobs,
    filteredJobs,
    filterStatus,
    filterProtocol,
    statusOptions,
    resetDiscoveryFilters,
    templates,
    probeOptions,
    protocolOptions,
    form,
    statCards,
    canSubmit,
    runJob,
    refresh,
  };
}

// Basic IPv4 CIDR validation (mirrors the backend @Matches guard).
const CIDR_RE = /^(\d{1,3}\.){3}\d{1,3}\/([0-9]|[12][0-9]|3[0-2])$/;
