/**
 * useNetworkTopologyData — state + derived view-models for the Network
 * Topology hub: live device counts and the catalog of topology sources.
 */
import { ref, computed, onMounted } from "vue";
import { useRouter } from "vue-router";
import { useI18n } from "vue-i18n";
import { getDevices, type NetworkDevice } from "@/api/network-monitoring";

export interface TopologySource {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  route: string;
  badge: "live" | "soon";
  color: string;
  description: string;
  dataSource: string;
}

interface SourceMeta {
  id: string;
  key: string;
  icon: string;
  route: string;
  badge: "live" | "soon";
  color: string;
  dataSource: string;
}

const SOURCE_META: SourceMeta[] = [
  { id: "vm-network", key: "vmNetwork", icon: "carbon:virtual-machine", route: "/signals/infra/network", badge: "live", color: "#3b82f6", dataSource: "TFO Agent — eBPF / netlink" },
  { id: "k8s-network", key: "k8sNetwork", icon: "carbon:logo-kubernetes", route: "/signals/kubernetes/network-map", badge: "live", color: "#326ce5", dataSource: "TFO Agent — cAdvisor / K8s API" },
  { id: "device-network", key: "deviceNetwork", icon: "carbon:network-3", route: "/monitoring/network-map", badge: "live", color: "#10b981", dataSource: "SNMP / NETCONF / LLDP-MIB" },
  { id: "service-mesh", key: "serviceMesh", icon: "carbon:connection-signal", route: "/signals/apm/service-map", badge: "live", color: "#8b5cf6", dataSource: "OpenTelemetry Traces / Envoy stats" },
  { id: "cloud-vpc", key: "cloudVpc", icon: "carbon:cloud", route: "/coming-soon/cloud-vpc-map", badge: "soon", color: "#f59e0b", dataSource: "AWS / Azure / GCP Cloud APIs" },
  { id: "sdwan", key: "sdwan", icon: "carbon:road", route: "/coming-soon/sdwan-topology", badge: "soon", color: "#f97316", dataSource: "Cisco Viptela / Fortinet / Versa APIs" },
];

export function useNetworkTopologyData() {
  const router = useRouter();
  const { t } = useI18n();

  const loading = ref(false);
  const devices = ref<NetworkDevice[]>([]);

  const sources = computed<TopologySource[]>(() =>
    SOURCE_META.map((m) => ({
      id: m.id,
      title: t(`network.topology.sources.${m.key}.title`),
      subtitle: t(`network.topology.sources.${m.key}.subtitle`),
      icon: m.icon,
      route: m.route,
      badge: m.badge,
      color: m.color,
      description: t(`network.topology.sources.${m.key}.description`),
      dataSource: m.dataSource,
    })),
  );
  const liveSourceCount = computed(() => SOURCE_META.filter((s) => s.badge === "live").length);

  const comingSoonCount = computed(() => SOURCE_META.filter((s) => s.badge === "soon").length);
  const totalDevices = computed(() => devices.value.length);
  const devicesUp = computed(() => devices.value.filter((d) => d.status === "up").length);
  const devicesDegraded = computed(() => devices.value.filter((d) => d.status === "degraded").length);
  const devicesDown = computed(() => devices.value.filter((d) => d.status === "down").length);
  const reachableDevices = computed(() => devicesUp.value + devicesDegraded.value);

  const statChips = computed(() => [
    { label: t("network.topology.stats.sources"), value: SOURCE_META.length, icon: "carbon:choropleth-map", accent: "primary" as const },
    { label: t("network.topology.stats.liveSources"), value: liveSourceCount.value, icon: "carbon:checkmark-outline", accent: "success" as const },
    { label: t("network.topology.stats.comingSoon"), value: comingSoonCount.value, icon: "carbon:time", accent: comingSoonCount.value > 0 ? ("warning" as const) : ("default" as const) },
    { label: t("network.topology.stats.snmpDevices"), value: totalDevices.value, icon: "carbon:network-4", accent: "info" as const },
    { label: t("network.topology.stats.devicesUp"), value: devicesUp.value, icon: "carbon:arrow-up", accent: "success" as const },
    { label: t("network.topology.stats.devicesDegraded"), value: devicesDegraded.value, icon: "carbon:warning-alt", accent: devicesDegraded.value > 0 ? ("warning" as const) : ("default" as const) },
    { label: t("network.topology.stats.devicesDown"), value: devicesDown.value, icon: "carbon:arrow-down", accent: devicesDown.value > 0 ? ("error" as const) : ("default" as const) },
    { label: t("network.topology.stats.reachable"), value: reachableDevices.value, icon: "carbon:connection-signal", accent: "success" as const },
  ]);

  function open(source: TopologySource): void {
    router.push(source.route);
  }

  onMounted(async () => {
    loading.value = true;
    try {
      devices.value = await getDevices();
    } catch {
      // Counts fall back to zero; tiles remain navigable.
    } finally {
      loading.value = false;
    }
  });

  return { loading, sources, statChips, open };
}
