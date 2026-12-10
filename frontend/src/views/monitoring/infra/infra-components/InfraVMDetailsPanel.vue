<script setup lang="ts">
// InfraVMDetailsPanel — right-side detail panel built on the shared
// TfoDetailPanel shell (same design scheme as the Agent detail panel:
// .detail-panel > __head / __stats / __body / __foot). Heavy sections
// (info, charts, events, raw JSON) are split into separate SFCs under
// ./infra-vm-details/ and loaded via defineAsyncComponent so their chunks
// download and their data fetches run in PARALLEL instead of blocking the
// panel's first paint.
import { computed, watch, defineAsyncComponent } from "vue";
import { useI18n } from "vue-i18n";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import { TfoSectionLabel } from "@/platform";
import type { ColorKeyValueRow } from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import type { InfraVirtualMachine } from "@/types/agent";
import { formatBytes } from "@/utils/format";

const InfraVMDetailsInfo = defineAsyncComponent(
  () => import("./infra-vm-details/InfraVMDetailsInfo.vue"),
);
const InfraVMDetailsCharts = defineAsyncComponent(
  () => import("./infra-vm-details/InfraVMDetailsCharts.vue"),
);
const InfraVMDetailsEvents = defineAsyncComponent(
  () => import("./infra-vm-details/InfraVMDetailsEvents.vue"),
);
const InfraVMDetailsRawJson = defineAsyncComponent(
  () => import("./infra-vm-details/InfraVMDetailsRawJson.vue"),
);

interface Props {
  show: boolean;
  vm: InfraVirtualMachine | null;
}

const props = defineProps<Props>();

const { t } = useI18n();

const emit = defineEmits<{
  "update:show": [value: boolean];
  "view-logs": [];
}>();

// Bridge the parent's v-model:show with TfoDetailPanel's layout-store open state
// so the existing index.vue wiring keeps working without changes.
const layoutStore = useLayoutStore();
watch(
  () => props.show,
  (v) => layoutStore.toggleDetailPanel(v),
  { immediate: true },
);
watch(
  () => layoutStore.detailPanelOpen,
  (v) => {
    if (!v && props.show) emit("update:show", false);
  },
);

type Accent = "success" | "warning" | "error";

const statusAccent = computed<Accent>(() => {
  if (props.vm?.status === "running") return "success";
  if (props.vm?.status === "pending") return "warning";
  return "error";
});

const statusColor = computed(() => {
  if (props.vm?.status === "running") return "#22c55e";
  if (props.vm?.status === "pending") return "#f59e0b";
  return "#ef4444";
});

// Header line-2 chip (real-data subtitle): host/IP · OS · provider · region.
const subtitle = computed(() => {
  if (!props.vm) return "";
  const host = props.vm.hostname || props.vm.privateIp || props.vm.publicIp;
  return [host, props.vm.os, `${props.vm.provider} · ${props.vm.region}`]
    .filter(Boolean)
    .join(" · ");
});

const labelRows = computed<ColorKeyValueRow[]>(() => {
  if (!props.vm) return [];
  const rows: ColorKeyValueRow[] = [
    { key: "cloud.provider", value: props.vm.provider, icon: "carbon:cloud", iconColor: "#6366f1" },
    { key: "cloud.region", value: props.vm.region, icon: "carbon:location", iconColor: "#0ea5e9" },
    { key: "instance.type", value: props.vm.instanceType, icon: "carbon:virtual-machine", iconColor: "#8b5cf6", mono: true },
  ];
  if (props.vm.k8s?.isK8sNode) {
    rows.push({ key: "kubernetes.io/role", value: "node", icon: "carbon:kubernetes", iconColor: "#14b8a6" });
  }
  return rows;
});

function handleViewLogs() {
  emit("view-logs");
}
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('monitoring.infra.detail.title')"
    icon="carbon:cloud-service-management"
  >
    <!-- Header line-2: real-data subtitle chip (host/IP · OS · provider · region) -->
    <template
      v-if="vm && subtitle"
      #title-extra
    >
      {{ subtitle }}
    </template>

    <!-- Stats row: small KPI cards (status, CPU cores, memory, disk) -->
    <template
      v-if="vm"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:status-change"
        :accent="statusAccent"
        :value-color="statusColor"
        :label="t('monitoring.infra.detail.stat.status')"
        :value="vm.status.toUpperCase()"
      />
      <TfoStatCard
        size="small"
        icon="carbon:chip"
        accent="primary"
        value-color="#3b82f6"
        :label="t('monitoring.infra.detail.stat.cpuCores')"
        :value="vm.cpu.cores"
      />
      <TfoStatCard
        size="small"
        icon="ph:memory-fill"
        accent="info"
        value-color="#06b6d4"
        :label="t('monitoring.infra.detail.stat.memory')"
        :value="formatBytes(vm.memory.total)"
      />
      <TfoStatCard
        size="small"
        icon="carbon:data-volume"
        accent="warning"
        value-color="#f59e0b"
        :label="t('monitoring.infra.detail.stat.disk')"
        :value="formatBytes(vm.disk.total)"
      />
    </template>

    <!-- Body: info + charts + labels + events + vm-logs + raw JSON -->
    <template v-if="vm">
      <!-- Status Banner + Basic Information + Workloads (async chunk) -->
      <InfraVMDetailsInfo :vm="vm" />

      <!-- Resource Usage + Trends (async chunk, owns its metrics fetch) -->
      <InfraVMDetailsCharts
        :show="show"
        :vm="vm"
      />

      <!-- Labels/Tags -->
      <TfoKeyValueColor
        :title="t('monitoring.infra.detail.labels')"
        icon="carbon:tag-group"
        :rows="labelRows"
      />

      <!-- Events (async chunk, owns its events fetch) -->
      <InfraVMDetailsEvents :vm="vm" />

      <!-- VM Logs -->
      <div class="detail-section">
        <TfoSectionLabel icon="carbon:document" :label="t('monitoring.infra.detail.vmLogs')" />
        <div class="logs-action-card">
          <div class="logs-action-info">
            <TfoIcon
              icon="carbon:cloud-service-management"
              class="logs-action-icon"
            />
            <div class="logs-action-text">
              <span class="logs-action-title">{{ t('monitoring.infra.detail.viewVmLogsTitle') }}</span>
              <span class="logs-action-desc">{{ t('monitoring.infra.detail.viewVmLogsDesc') }}</span>
            </div>
          </div>
          <TfoButton
            variant="primary"
            size="sm"
            @click="handleViewLogs"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:arrow-right" />
            </template>
            {{ t('monitoring.infra.actions.viewLogs') }}
          </TfoButton>
        </div>
      </div>

      <!-- Raw JSON (async chunk) -->
      <InfraVMDetailsRawJson :vm="vm" />
    </template>

    <!-- Footer actions -->
    <template
      v-if="vm"
      #foot
    >
      <TfoButton
        variant="ghost"
        size="sm"
        @click="emit('update:show', false)"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/infra/infra-components/InfraVMDetailsPanel.scss"></style>
