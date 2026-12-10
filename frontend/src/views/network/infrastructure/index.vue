<script setup lang="ts">
// Network Infrastructure Console (NIC) — Wave 1 thin orchestrator.
import { ref, computed } from "vue";
import { useRouter } from "vue-router";
import { brandDefaults } from "@/config";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import {
  TfoFilterSection,
  TfoSelect,
  TfoIcon,
  TfoButton,
  TfoBadge,
  TfoSeverityBanner,
  type TreeNavNode,
} from "@/platform";
import type { NicDevice } from "@/api/network-infrastructure";
import {
  InfraStatPanels,
  InfraHealthGridSection,
  InfraProbeTreeSection,
  InfraDeviceTable,
  InfraSensorLibrarySection,
  InfraDeviceSensorsPanel,
} from "./components";
import { useNetworkInfraData } from "./useNetworkInfraData";

const router = useRouter();

const {
  t,
  loading,
  statCards,
  healthTiles,
  healthPct,
  treeNodes,
  defaultExpanded,
  devices,
  filteredDevices,
  filterStatus,
  filterType,
  filterVendor,
  statusOptions,
  typeOptions,
  vendorOptions,
  resetDeviceFilters,
  refresh,
  sensorGroups,
} = useNetworkInfraData();

const downDevices = computed(
  () => devices.value.filter((d) => d.status === "down").length,
);

function openDevice(id: string) {
  void router.push(`/network/inventory/${id}`);
}
function onTreeSelect(node: TreeNavNode) {
  openDevice(node.id);
}
function onViewDevice(device: NicDevice) {
  openDevice(device.id);
}

// Sensors detail panel
const sensorsDevice = ref<NicDevice | null>(null);
const sensorsPanelShow = ref(false);
function onDeviceSensors(device: NicDevice) {
  sensorsDevice.value = device;
  sensorsPanelShow.value = true;
}
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="t('network.infrastructure.title')"
      :subtitle="t('network.infrastructure.subtitle', { company: brandDefaults.companyName })"
    />

    <!-- MANDATORY stat panel row (8 cards) — first content block -->
    <InfraStatPanels :cards="statCards" />

    <!-- TFO Filter — directly after the stat-panel row (page standard) -->
    <TfoFilterSection
      :title="t('network.infrastructure.filter.title')"
      icon="filter"
    >
      <template #actions>
        <TfoBadge :variant="filteredDevices.length > 0 ? 'success' : 'error'">
          <span class="badge-number">{{ filteredDevices.length }}</span>
          / {{ devices.length }}
        </TfoBadge>
        <div class="filter-buttons">
          <TfoButton
            variant="secondary"
            size="sm"
            @click="resetDeviceFilters"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:reset" :size="14" />
            </template>
            {{ t('common.reset') }}
          </TfoButton>
          <TfoButton
            variant="primary"
            size="sm"
            :loading="loading"
            @click="refresh"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:renew" :size="14" />
            </template>
            {{ t('common.refresh') }}
          </TfoButton>
        </div>
      </template>
      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:status-change" /> {{ t('network.shared.fields.status') }}
          </label>
          <TfoSelect
            v-model:value="filterStatus"
            :options="statusOptions"
            :placeholder="t('network.infrastructure.filter.allStatuses')"
            multiple
            size="small"
            clearable
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:category" /> {{ t('network.infrastructure.filter.type') }}
          </label>
          <TfoSelect
            v-model:value="filterType"
            :options="typeOptions"
            :placeholder="t('network.infrastructure.filter.allTypes')"
            multiple
            size="small"
            clearable
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:enterprise" /> {{ t('network.infrastructure.filter.vendor') }}
          </label>
          <TfoSelect
            v-model:value="filterVendor"
            :options="vendorOptions"
            :placeholder="t('network.infrastructure.filter.allVendors')"
            multiple
            size="small"
            clearable
          />
        </div>
      </div>
    </TfoFilterSection>

    <TfoSeverityBanner
      v-if="downDevices > 0"
      severity="critical"
      :title="t('network.infrastructure.banner.title')"
      :description="t('network.infrastructure.banner.desc')"
      :count="downDevices"
    />

    <!-- Health grid + probe tree side by side -->
    <div class="grid grid--2">
      <InfraHealthGridSection
        :tiles="healthTiles"
        :health-pct="healthPct"
        :loading="loading"
        @tile-click="openDevice"
      />
      <InfraProbeTreeSection
        :nodes="treeNodes"
        :default-expanded="defaultExpanded"
        :loading="loading"
        @select="onTreeSelect"
      />
    </div>

    <!-- Device inventory -->
    <InfraDeviceTable
      :devices="filteredDevices"
      :loading="loading"
      @view="onViewDevice"
      @sensors="onDeviceSensors"
    />

    <!-- Sensor library -->
    <InfraSensorLibrarySection
      :groups="sensorGroups"
      :loading="loading"
    />

    <!-- Device sensors detail panel (Wave 2) -->
    <InfraDeviceSensorsPanel
      v-model:show="sensorsPanelShow"
      :device="sensorsDevice"
    />
  </div>
</template>
