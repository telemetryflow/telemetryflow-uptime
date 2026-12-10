/**
 * Agent monitoring store
 * Updated: TASK-02 - Uses agentsApi instead of direct mock data
 */

import { defineStore } from "pinia";
import { ref, computed } from "vue";
import type { AgentInfo } from "@/types/agent";
import { agentsApi, type AgentHealthHistory } from "@/api";
import { normalizeOSName } from "@/utils/osIcons";
import { useAppStore } from "@/store/app";

export const useAgentStore = defineStore("agent", () => {
  // State
  const agents = ref<AgentInfo[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const selectedAgentId = ref<string | null>(null);
  const selectedProvider = ref<string[]>([]);
  const selectedRegion = ref<string[]>([]);
  const selectedStatus = ref<string[]>([]);
  const selectedOS = ref<string[]>([]);
  const selectedTag = ref<string[]>([]);
  const selectedInstanceType = ref<string[]>([]);
  const selectedRole = ref<string[]>([]);
  const selectedVMFilter = ref<string[]>([]);

  // Getters (all agents — unfiltered)
  const agentCount = computed(() => agents.value.length);
  const onlineAgents = computed(
    () => agents.value.filter((a) => a.status === "online").length,
  );
  const offlineAgents = computed(
    () => agents.value.filter((a) => a.status === "offline").length,
  );
  const warningAgents = computed(
    () => agents.value.filter((a) => a.status === "warning").length,
  );

  // Host-type based getters
  const k8sNodeAgents = computed(() =>
    agents.value.filter((a) => a.host?.type === "k8s-node"),
  );
  const vmAgents = computed(() =>
    agents.value.filter((a) => a.host?.type === "vm"),
  );
  const k8sNodeAgentCount = computed(() => k8sNodeAgents.value.length);
  const vmAgentCount = computed(() => vmAgents.value.length);

  const selectedAgent = computed(
    () => agents.value.find((a) => a.id === selectedAgentId.value) || null,
  );

  const totalCPU = computed(() =>
    agents.value.reduce((sum, a) => sum + a.metrics.cpu.cores, 0),
  );

  const totalMemory = computed(() =>
    agents.value.reduce((sum, a) => sum + a.metrics.memory.total, 0),
  );

  const avgCPUUsage = computed(() => {
    if (agents.value.length === 0) return 0;
    const sum = agents.value.reduce((acc, a) => acc + a.metrics.cpu.usage, 0);
    return sum / agents.value.length;
  });

  const avgMemoryUsage = computed(() => {
    if (agents.value.length === 0) return 0;
    const sum = agents.value.reduce(
      (acc, a) => acc + a.metrics.memory.usedPercent,
      0,
    );
    return sum / agents.value.length;
  });

  // Filtered stat getters — respond to active filters
  const filteredAgentCount = computed(() => filteredAgents.value.length);
  const filteredOnlineAgents = computed(
    () => filteredAgents.value.filter((a) => a.status === "online").length,
  );
  const filteredOfflineAgents = computed(
    () => filteredAgents.value.filter((a) => a.status === "offline").length,
  );
  const filteredWarningAgents = computed(
    () => filteredAgents.value.filter((a) => a.status === "warning").length,
  );
  const filteredTotalCPU = computed(() =>
    filteredAgents.value.reduce((sum, a) => sum + a.metrics.cpu.cores, 0),
  );
  const filteredTotalMemory = computed(() =>
    filteredAgents.value.reduce((sum, a) => sum + a.metrics.memory.total, 0),
  );
  const filteredAvgCPUUsage = computed(() => {
    if (filteredAgents.value.length === 0) return 0;
    const sum = filteredAgents.value.reduce((acc, a) => acc + a.metrics.cpu.usage, 0);
    return sum / filteredAgents.value.length;
  });
  const filteredAvgMemoryUsage = computed(() => {
    if (filteredAgents.value.length === 0) return 0;
    const sum = filteredAgents.value.reduce(
      (acc, a) => acc + a.metrics.memory.usedPercent,
      0,
    );
    return sum / filteredAgents.value.length;
  });

  const availableTags = computed(() => {
    const tagSet = new Set<string>();
    agents.value.forEach((agent) => {
      tagSet.add(agent.status);
      tagSet.add(agent.systemInfo.platform);
      tagSet.add(`v${agent.version}`);
      tagSet.add(`${agent.metrics.cpu.cores} cores`);
    });
    return Array.from(tagSet).sort();
  });

  const availableOS = computed(() => {
    const osSet = new Set<string>();
    agents.value.forEach((agent) => {
      const normalizedOS = normalizeOSName(agent.systemInfo.platform);
      osSet.add(normalizedOS);
    });
    return Array.from(osSet).sort();
  });

  // Instance type options (cascading: filtered by provider AND region)
  const instanceTypes = computed(() => {
    const instanceTypeSet = new Set<string>();
    agents.value
      .filter((agent) => {
        if (selectedProvider.value.length && !selectedProvider.value.includes(agent.host?.provider ?? "")) return false;
        if (selectedRegion.value.length && !selectedRegion.value.includes(agent.host?.region ?? "")) return false;
        return true;
      })
      .forEach((agent) => {
        if (agent.host?.instanceType) {
          instanceTypeSet.add(agent.host.instanceType);
        }
      });
    return Array.from(instanceTypeSet).sort();
  });

  const availableStatuses = computed(() => {
    const statusSet = new Set<string>();

    agents.value.forEach((agent) => {
      statusSet.add(agent.status);
    });

    return Array.from(statusSet).sort();
  });

  // Provider options (extracted from agent host info)
  const providers = computed(() => {
    const providerSet = new Set<string>();
    agents.value.forEach((agent) => {
      if (agent.host?.provider) {
        providerSet.add(agent.host.provider);
      }
    });
    return Array.from(providerSet).sort();
  });

  // Region options (filtered by selected provider)
  const regions = computed(() => {
    const regionSet = new Set<string>();
    agents.value
      .filter(
        (agent) =>
          !selectedProvider.value.length ||
          selectedProvider.value.includes(agent.host?.provider ?? ""),
      )
      .forEach((agent) => {
        if (agent.host?.region) {
          regionSet.add(agent.host.region);
        }
      });
    return Array.from(regionSet).sort();
  });

  /** VM/hostname names for dropdown — cascading from provider/region/status */
  const vmNames = computed(() => {
    return agents.value
      .filter((a) => {
        if (selectedProvider.value.length && !selectedProvider.value.includes(a.host?.provider ?? "")) return false;
        if (selectedRegion.value.length && !selectedRegion.value.includes(a.host?.region ?? "")) return false;
        if (selectedStatus.value.length && !selectedStatus.value.includes(a.status)) return false;
        return true;
      })
      .map((a) => a.systemInfo?.hostname || a.name || a.id)
      .sort();
  });

  const filteredAgents = computed(() => {
    return agents.value.filter((agent) => {
      if (
        selectedProvider.value.length &&
        !selectedProvider.value.includes(agent.host?.provider ?? "")
      ) {
        return false;
      }

      if (selectedRegion.value.length && !selectedRegion.value.includes(agent.host?.region ?? "")) {
        return false;
      }

      if (selectedStatus.value.length && !selectedStatus.value.includes(agent.status)) {
        return false;
      }

      if (selectedOS.value.length) {
        const normalizedOS = normalizeOSName(agent.systemInfo.platform);
        if (!selectedOS.value.includes(normalizedOS)) return false;
      }

      if (selectedTag.value.length) {
        const agentTags = [
          agent.status,
          agent.systemInfo.platform,
          `v${agent.version}`,
          `${agent.metrics.cpu.cores} cores`,
        ];
        if (!selectedTag.value.some((t) => agentTags.includes(t))) return false;
      }

      if (selectedInstanceType.value.length && !selectedInstanceType.value.includes(agent.host?.instanceType ?? "")) {
        return false;
      }

      if (selectedRole.value.length) {
        const hostType = agent.host?.type || "vm";
        if (!selectedRole.value.includes(hostType)) return false;
      }

      if (selectedVMFilter.value.length) {
        const vmLabel = agent.systemInfo?.hostname || agent.name || agent.id;
        if (!selectedVMFilter.value.includes(vmLabel)) return false;
      }

      return true;
    });
  });

  // Pagination state
  const currentPage = ref(1);
  const pageSize = ref(20);
  const totalAgents = ref(0);
  const totalPages = ref(0);

  // Selected agent health history
  const selectedAgentHealth = ref<AgentHealthHistory | null>(null);

  // Actions
  const fetchAgents = async (params?: { page?: number; limit?: number }) => {
    loading.value = true;
    error.value = null;

    try {
      const appStore = useAppStore();
      const rangeMs = appStore.globalTimeRange.end - appStore.globalTimeRange.start;
      const lastSeenWithinMinutes = Math.max(1, Math.floor(rangeMs / 60000));

      const response = await agentsApi.listAgents({
        page: params?.page || currentPage.value,
        limit: params?.limit || pageSize.value,
        status: selectedStatus.value.length ? selectedStatus.value.join(',') : undefined,
        provider: selectedProvider.value.length ? selectedProvider.value.join(',') : undefined,
        region: selectedRegion.value.length ? selectedRegion.value.join(',') : undefined,
        lastSeenWithinMinutes,
      });

      agents.value = response.data;
      totalAgents.value = response.total;
      totalPages.value = response.totalPages;
      currentPage.value = response.page;
    } catch (e) {
      error.value = e instanceof Error ? e.message : "Failed to fetch agents";
      console.error("Failed to fetch agents:", e);
    } finally {
      loading.value = false;
    }
  };

  const fetchAgentById = async (id: string) => {
    try {
      const agent = await agentsApi.getAgent(id);
      // Update in local state if exists
      const index = agents.value.findIndex((a) => a.id === id);
      if (index >= 0) {
        agents.value[index] = agent;
      }
      return agent;
    } catch (e) {
      console.error("Failed to fetch agent:", e);
      throw e;
    }
  };

  const fetchAgentHealth = async (id: string, params?: { limit?: number }) => {
    try {
      const health = await agentsApi.getAgentHealth(id, params);
      selectedAgentHealth.value = health;
      return health;
    } catch (e) {
      console.error("Failed to fetch agent health:", e);
      throw e;
    }
  };

  const selectAgent = (agentId: string | null) => {
    selectedAgentId.value = agentId;
  };

  const setProvider = (provider: string[]) => {
    selectedProvider.value = provider;
    selectedRegion.value = [];
    selectedInstanceType.value = [];
  };

  const setRegion = (region: string[]) => {
    selectedRegion.value = region;
  };

  const setStatus = (status: string[]) => {
    selectedStatus.value = status;
  };

  const setOS = (os: string[]) => {
    selectedOS.value = os;
  };

  const setTag = (tag: string[]) => {
    selectedTag.value = tag;
  };

  const setInstanceType = (instanceType: string[]) => {
    selectedInstanceType.value = instanceType;
  };

  const setRole = (role: string[]) => {
    selectedRole.value = role;
  };

  const setVMFilter = (vm: string[]) => {
    selectedVMFilter.value = vm;
  };

  const refreshData = () => {
    fetchAgents();
  };

  // Reset ALL filters to default values (global reset function)
  const resetAllFilters = () => {
    selectedProvider.value = [];
    selectedRegion.value = [];
    selectedStatus.value = [];
    selectedOS.value = [];
    selectedTag.value = [];
    selectedInstanceType.value = [];
    selectedRole.value = [];
    selectedVMFilter.value = [];
  };

  return {
    // State
    agents,
    loading,
    error,
    selectedAgentId,
    selectedProvider,
    selectedRegion,
    selectedStatus,
    selectedOS,
    selectedTag,
    selectedInstanceType,
    selectedRole,
    selectedVMFilter,
    currentPage,
    pageSize,
    totalAgents,
    totalPages,
    selectedAgentHealth,
    // Getters
    agentCount,
    onlineAgents,
    offlineAgents,
    warningAgents,
    k8sNodeAgents,
    vmAgents,
    k8sNodeAgentCount,
    vmAgentCount,
    selectedAgent,
    totalCPU,
    totalMemory,
    avgCPUUsage,
    avgMemoryUsage,
    filteredAgentCount,
    filteredOnlineAgents,
    filteredOfflineAgents,
    filteredWarningAgents,
    filteredTotalCPU,
    filteredTotalMemory,
    filteredAvgCPUUsage,
    filteredAvgMemoryUsage,
    providers,
    regions,
    availableStatuses,
    availableOS,
    availableTags,
    instanceTypes,
    vmNames,
    filteredAgents,
    // Actions
    fetchAgents,
    fetchAgentById,
    fetchAgentHealth,
    selectAgent,
    setProvider,
    setRegion,
    setStatus,
    setOS,
    setTag,
    setInstanceType,
    setRole,
    setVMFilter,
    refreshData,
    resetAllFilters,
  };
});
