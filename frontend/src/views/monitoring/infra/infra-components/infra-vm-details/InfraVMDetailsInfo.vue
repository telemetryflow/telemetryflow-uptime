<script setup lang="ts">
// Async-loaded section of InfraVMDetailsPanel: status banner + basic info +
// workloads (K8s). Mirrors AgentDetailsInfo — a status banner followed by
// TfoKeyValueColor (global colorful info-table standard).
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { TfoKeyValueColor, type ColorKeyValueRow } from "@/platform";
import type { InfraVirtualMachine } from "@/types/agent";

const props = defineProps<{
  vm: InfraVirtualMachine;
}>();

const { t } = useI18n();

const statusConfig: Record<
  string,
  { color: string; bg: string; borderColor: string }
> = {
  running: {
    color: "#22c55e",
    bg: "rgba(34, 197, 94, 0.1)",
    borderColor: "rgba(34, 197, 94, 0.2)",
  },
  pending: {
    color: "#f59e0b",
    bg: "rgba(245, 158, 11, 0.1)",
    borderColor: "rgba(245, 158, 11, 0.2)",
  },
  stopped: {
    color: "#ef4444",
    bg: "rgba(239, 68, 68, 0.1)",
    borderColor: "rgba(239, 68, 68, 0.2)",
  },
  terminated: {
    color: "#7c3aed",
    bg: "rgba(124, 58, 237, 0.1)",
    borderColor: "rgba(124, 58, 237, 0.2)",
  },
};

const vmStatus = computed(
  () => statusConfig[props.vm.status] || statusConfig.stopped,
);

const infoRows = computed<ColorKeyValueRow[]>(() => {
  const rows: ColorKeyValueRow[] = [
    { key: t("monitoring.infra.detail.info.vmId"), value: props.vm.id, icon: "carbon:fingerprint-recognition", iconColor: "#6366f1", mono: true },
    { key: t("monitoring.infra.detail.info.name"), value: props.vm.name, icon: "carbon:tag", iconColor: "#3b82f6" },
    { key: t("monitoring.infra.detail.info.provider"), value: props.vm.provider, icon: "carbon:cloud", iconColor: "#0ea5e9" },
    { key: t("monitoring.infra.detail.info.region"), value: props.vm.region, icon: "carbon:location", iconColor: "#14b8a6" },
    { key: t("monitoring.infra.detail.info.instanceType"), value: props.vm.instanceType, icon: "carbon:virtual-machine", iconColor: "#8b5cf6", mono: true },
    { key: t("monitoring.infra.detail.info.status"), value: props.vm.status.toUpperCase(), icon: "carbon:pulse", iconColor: vmStatus.value.color, valueColor: vmStatus.value.color },
  ];
  if (props.vm.k8s?.isK8sNode) {
    rows.push({
      key: t("monitoring.infra.detail.info.kubernetesRole"),
      value: (props.vm.k8s.nodeRole ?? []).join(", "),
      icon: "carbon:kubernetes",
      iconColor: "#326ce5",
    });
  }
  return rows;
});

const workloadRows = computed<ColorKeyValueRow[]>(() => {
  if (!props.vm.k8s?.isK8sNode) return [];
  return [
    { key: t("monitoring.infra.detail.workload.podsRunning"), value: props.vm.k8s.podsRunning, icon: "carbon:play-filled", iconColor: "#22c55e", mono: true },
    { key: t("monitoring.infra.detail.workload.podsCapacity"), value: props.vm.k8s.podsCapacity, icon: "carbon:container-registry", iconColor: "#f59e0b", mono: true },
    { key: t("monitoring.infra.detail.workload.clusterName"), value: props.vm.k8s.clusterName, icon: "carbon:kubernetes-alt", iconColor: "#326ce5" },
  ];
});
</script>

<template>
  <!-- Status Banner -->
  <div
    class="status-banner"
    :class="vm.status"
    :style="{
      backgroundColor: vmStatus.bg,
      color: vmStatus.color,
      borderColor: vmStatus.borderColor,
    }"
  >
    <TfoIcon
      :icon="
        vm.status === 'running'
          ? 'carbon:checkmark-filled'
          : vm.status === 'pending'
            ? 'carbon:time-filled'
            : vm.status === 'stopped'
              ? 'carbon:stop-filled'
              : 'carbon:close-filled'
      "
    />
    <span><strong>{{ vm.status.toUpperCase() }}</strong> -
      {{ vm.name }}</span>
  </div>

  <!-- Basic Information -->
  <TfoKeyValueColor
    :title="t('monitoring.infra.detail.basicInfo')"
    icon="carbon:information"
    :rows="infoRows"
  />

  <!-- Workloads (if K8s node) -->
  <TfoKeyValueColor
    v-if="vm.k8s?.isK8sNode"
    :title="t('monitoring.infra.detail.workloads')"
    icon="carbon:application"
    :rows="workloadRows"
  />
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/infra/infra-components/InfraVMDetailsPanel.scss"></style>
