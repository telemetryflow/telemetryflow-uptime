/**
 * Infrastructure monitoring store
 */

import { defineStore } from "pinia";
import { ref, computed } from "vue";
import type { InfraVirtualMachine, InfraMetrics } from "@/types/agent";
import { infrastructureApi } from "@/api/infrastructure";

export const useInfraStore = defineStore("infra", () => {
  // State
  const virtualMachines = ref<InfraVirtualMachine[]>([]);
  const loading = ref(false);
  const error = ref<string | null>(null);
  const selectedVMId = ref<string | null>(null);
  const selectedProvider = ref<string[]>([]);
  const selectedRegion = ref<string[]>([]);
  const selectedInstanceType = ref<string[]>([]);
  const selectedStatus = ref<string[]>([]);
  const selectedRole = ref<string[]>([]);
  const selectedVMFilter = ref<string[]>([]);

  // Getters
  const metrics = computed<InfraMetrics>(() => {
    const vms = filteredVMs.value;
    const k8sVMs = vms.filter((vm) => vm.k8s?.isK8sNode);

    return {
      totalVMs: vms.length,
      runningVMs: vms.filter((vm) => vm.status === "running").length,
      stoppedVMs: vms.filter((vm) => vm.status === "stopped").length,
      totalCPU: vms.reduce((sum, vm) => sum + vm.cpu.cores, 0),
      usedCPU: vms.reduce(
        (sum, vm) => sum + (vm.cpu.usage * vm.cpu.cores) / 100,
        0,
      ),
      totalMemory: vms.reduce((sum, vm) => sum + vm.memory.total, 0),
      usedMemory: vms.reduce((sum, vm) => sum + vm.memory.used, 0),
      totalDisk: vms.reduce((sum, vm) => sum + vm.disk.total, 0),
      usedDisk: vms.reduce((sum, vm) => sum + vm.disk.used, 0),
      networkIn: vms.reduce((sum, vm) => sum + vm.network.bytesIn, 0),
      networkOut: vms.reduce((sum, vm) => sum + vm.network.bytesOut, 0),
      k8sNodes: k8sVMs.length,
      k8sPods: k8sVMs.reduce((sum, vm) => sum + (vm.k8s?.podsRunning || 0), 0),
    };
  });

  const providers = computed(() => {
    const providerSet = new Set(virtualMachines.value.map((vm) => vm.provider));
    return Array.from(providerSet).sort();
  });

  const regions = computed(() => {
    const regionSet = new Set(
      virtualMachines.value
        .filter(
          (vm) =>
            !selectedProvider.value.length ||
            selectedProvider.value.includes(vm.provider),
        )
        .map((vm) => vm.region),
    );
    return Array.from(regionSet).sort();
  });

  const instanceTypes = computed(() => {
    const instanceTypeSet = new Set(
      virtualMachines.value
        .filter((vm) => {
          if (
            selectedProvider.value.length &&
            !selectedProvider.value.includes(vm.provider)
          )
            return false;
          if (
            selectedRegion.value.length &&
            !selectedRegion.value.includes(vm.region)
          )
            return false;
          return true;
        })
        .map((vm) => vm.instanceType),
    );
    return Array.from(instanceTypeSet).sort();
  });

  const availableStatuses = computed(() => {
    const statusSet = new Set<string>();
    virtualMachines.value.forEach((vm) => {
      statusSet.add(vm.status);
    });
    return Array.from(statusSet).sort();
  });

  const availableRoles = computed(() => {
    const roleSet = new Set<string>();
    virtualMachines.value.forEach((vm) => {
      if (vm.k8s?.isK8sNode) {
        roleSet.add("k8s-node");
      } else {
        roleSet.add("vm");
      }
    });
    return Array.from(roleSet).sort();
  });

  /** VM names for dropdown — cascading from provider/region/status filters */
  const vmNames = computed(() => {
    return virtualMachines.value
      .filter((vm) => {
        if (
          selectedProvider.value.length &&
          !selectedProvider.value.includes(vm.provider)
        )
          return false;
        if (
          selectedRegion.value.length &&
          !selectedRegion.value.includes(vm.region)
        )
          return false;
        if (
          selectedStatus.value.length &&
          !selectedStatus.value.includes(vm.status)
        )
          return false;
        return true;
      })
      .map((vm) => vm.hostname || vm.name || vm.id)
      .sort();
  });

  const filteredVMs = computed(() => {
    return virtualMachines.value.filter((vm) => {
      if (
        selectedProvider.value.length &&
        !selectedProvider.value.includes(vm.provider)
      )
        return false;
      if (
        selectedRegion.value.length &&
        !selectedRegion.value.includes(vm.region)
      )
        return false;
      if (
        selectedInstanceType.value.length &&
        !selectedInstanceType.value.includes(vm.instanceType)
      )
        return false;
      if (
        selectedStatus.value.length &&
        !selectedStatus.value.includes(vm.status)
      )
        return false;
      if (selectedRole.value.length) {
        const isK8sNode = vm.k8s?.isK8sNode || false;
        if (
          selectedRole.value.includes("k8s-node") &&
          selectedRole.value.includes("vm")
        )
          return true;
        if (selectedRole.value.includes("k8s-node") && !isK8sNode)
          return false;
        if (selectedRole.value.includes("vm") && isK8sNode) return false;
      }
      if (selectedVMFilter.value.length) {
        const vmLabel = vm.hostname || vm.name || vm.id;
        if (!selectedVMFilter.value.includes(vmLabel)) return false;
      }
      return true;
    });
  });

  const selectedVM = computed(
    () =>
      virtualMachines.value.find((vm) => vm.id === selectedVMId.value) || null,
  );

  // Actions
  const fetchVirtualMachines = async () => {
    loading.value = true;
    error.value = null;

    try {
      virtualMachines.value = await infrastructureApi.listVMs();
    } catch (e) {
      error.value =
        e instanceof Error ? e.message : "Failed to fetch virtual machines";
      console.error("Failed to fetch virtual machines:", e);
    } finally {
      loading.value = false;
    }
  };

  const selectVM = (vmId: string | null) => {
    selectedVMId.value = vmId;
  };

  const setProvider = (provider: string[]) => {
    selectedProvider.value = provider;
    selectedRegion.value = [];
    selectedInstanceType.value = [];
  };

  const setRegion = (region: string[]) => {
    selectedRegion.value = region;
  };

  const setInstanceType = (instanceType: string[]) => {
    selectedInstanceType.value = instanceType;
  };

  const setStatus = (status: string[]) => {
    selectedStatus.value = status;
  };

  const setRole = (role: string[]) => {
    selectedRole.value = role;
  };

  const setVMFilter = (vm: string[]) => {
    selectedVMFilter.value = vm;
  };

  const refreshData = () => {
    fetchVirtualMachines();
  };

  // Reset ALL filters to default values (global reset function)
  const resetAllFilters = () => {
    selectedProvider.value = [];
    selectedRegion.value = [];
    selectedInstanceType.value = [];
    selectedStatus.value = [];
    selectedRole.value = [];
    selectedVMFilter.value = [];
  };

  return {
    // State
    virtualMachines,
    loading,
    error,
    selectedVMId,
    selectedProvider,
    selectedRegion,
    selectedInstanceType,
    selectedStatus,
    selectedRole,
    selectedVMFilter,
    // Getters
    metrics,
    providers,
    regions,
    instanceTypes,
    availableStatuses,
    availableRoles,
    vmNames,
    filteredVMs,
    selectedVM,
    // Actions
    fetchVirtualMachines,
    selectVM,
    setProvider,
    setRegion,
    setInstanceType,
    setStatus,
    setRole,
    setVMFilter,
    refreshData,
    resetAllFilters,
  };
});
