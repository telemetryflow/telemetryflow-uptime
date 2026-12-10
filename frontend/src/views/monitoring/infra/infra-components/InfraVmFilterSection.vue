<script setup lang="ts">
// Shared VM filter section for the infra metric list pages (CPU/RAM/Storage/
// Network) — mirrors the Agent Monitoring TfoFilterSection: count badge +
// Apply/Refresh actions, applied-filter badge row, and the provider/region/
// status/instance-type/role/VM select grid. All filter state is store-backed
// (useInfraStore), so this component is self-contained; the page only passes the
// filtered/total counts and listens for apply/refresh.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NButton } from "naive-ui";
import { TfoFilterSection, TfoIcon, TfoBadge, TfoSelect } from "@/platform";
import { useInfraStore } from "@/store";
import { INFRA_FILTER_BADGE_VARIANTS } from "../useInfraMetricData";

defineProps<{ filteredCount: number; totalCount: number }>();
const emit = defineEmits<{ apply: []; refresh: [] }>();

const { t } = useI18n();
const infraStore = useInfraStore();

const selectedProvider = computed({
  get: () => infraStore.selectedProvider,
  set: (v) => infraStore.setProvider(v),
});
const selectedRegion = computed({
  get: () => infraStore.selectedRegion,
  set: (v) => infraStore.setRegion(v),
});
const selectedInstanceType = computed({
  get: () => infraStore.selectedInstanceType,
  set: (v) => infraStore.setInstanceType(v),
});
const selectedStatus = computed({
  get: () => infraStore.selectedStatus,
  set: (v) => infraStore.setStatus(v),
});
const selectedRole = computed({
  get: () => infraStore.selectedRole,
  set: (v) => infraStore.setRole(v),
});
const selectedVM = computed({
  get: () => infraStore.selectedVMFilter,
  set: (v) => infraStore.setVMFilter(v),
});

const providerOptions = computed(() =>
  infraStore.providers.map((p) => ({ label: p.toUpperCase(), value: p })),
);
const regionOptions = computed(() =>
  infraStore.regions.map((r) => ({ label: r, value: r })),
);
const instanceTypeOptions = computed(() =>
  infraStore.instanceTypes.map((t) => ({ label: t, value: t })),
);
const statusOptions = computed(() =>
  infraStore.availableStatuses.map((s) => ({
    label: s.charAt(0).toUpperCase() + s.slice(1),
    value: s,
  })),
);
const roleOptions = computed(() => [
  { label: t("monitoring.infra.filter.roleK8sNode"), value: "k8s-node" },
  { label: t("monitoring.infra.filter.roleVm"), value: "vm" },
]);
const vmOptions = computed(() =>
  infraStore.vmNames.map((name) => ({ label: name, value: name })),
);

const appliedFilterLabels = computed(() => {
  const labels: string[] = [];
  if (selectedProvider.value.length > 0)
    labels.push(selectedProvider.value.map((v) => v.toUpperCase()).join(", "));
  if (selectedRegion.value.length > 0)
    labels.push(selectedRegion.value.join(", "));
  if (selectedStatus.value.length > 0)
    labels.push(selectedStatus.value.join(", "));
  if (selectedInstanceType.value.length > 0)
    labels.push(selectedInstanceType.value.join(", "));
  if (selectedRole.value.length > 0)
    labels.push(
      selectedRole.value
        .map((r) => (r === "k8s-node" ? t("monitoring.infra.filter.roleK8sNode") : t("monitoring.infra.filter.roleVm")))
        .join(", "),
    );
  if (selectedVM.value.length > 0) labels.push(selectedVM.value.join(", "));
  return labels;
});
</script>

<template>
  <TfoFilterSection :title="t('monitoring.infra.filter.title')" icon="filter" collapsible>
    <template #actions>
      <TfoBadge :variant="filteredCount > 0 ? 'success' : 'error'">
        <span class="badge-number">{{ filteredCount }}</span>
        / {{ totalCount }}
      </TfoBadge>
      <div class="filter-buttons">
        <NButton type="primary" size="small" @click="emit('apply')">
          <template #icon><TfoIcon icon="carbon:checkmark" /></template>
          {{ t('common.apply') }}
        </NButton>
        <NButton ghost size="small" class="filter-btn-ghost" @click="emit('refresh')">
          <template #icon><TfoIcon icon="carbon:restart" /></template>
          {{ t('common.refresh') }}
        </NButton>
      </div>
    </template>

    <div v-if="appliedFilterLabels.length > 0" class="current-filter-status">
      <span class="filter-status-label">{{ t('monitoring.infra.filter.showing') }}</span>
      <TfoBadge
        v-for="(label, idx) in appliedFilterLabels"
        :key="idx"
        :variant="INFRA_FILTER_BADGE_VARIANTS[idx % INFRA_FILTER_BADGE_VARIANTS.length]"
      >
        {{ label }}
      </TfoBadge>
    </div>

    <div class="filter-row">
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:cloud" /> {{ t('monitoring.infra.filter.provider') }}</label>
        <TfoSelect v-model:value="selectedProvider" :options="providerOptions" :placeholder="t('monitoring.infra.filter.allProviders')" size="small" class="filter-select" multiple clearable filterable max-tag-count="responsive" />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:location" /> {{ t('monitoring.infra.filter.region') }}</label>
        <TfoSelect v-model:value="selectedRegion" :options="regionOptions" :placeholder="t('monitoring.infra.filter.allRegions')" size="small" class="filter-select" multiple clearable filterable max-tag-count="responsive" />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:status-change" /> {{ t('monitoring.infra.filter.status') }}</label>
        <TfoSelect v-model:value="selectedStatus" :options="statusOptions" :placeholder="t('monitoring.infra.filter.allStatuses')" size="small" class="filter-select" multiple clearable max-tag-count="responsive" />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:chip" /> {{ t('monitoring.infra.filter.instanceType') }}</label>
        <TfoSelect v-model:value="selectedInstanceType" :options="instanceTypeOptions" :placeholder="t('monitoring.infra.filter.allTypes')" size="small" class="filter-select" multiple clearable filterable max-tag-count="responsive" />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:license" /> {{ t('monitoring.infra.filter.role') }}</label>
        <TfoSelect v-model:value="selectedRole" :options="roleOptions" :placeholder="t('monitoring.infra.filter.allRoles')" size="small" class="filter-select" multiple clearable max-tag-count="responsive" />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:virtual-machine" /> {{ t('monitoring.infra.filter.virtualMachine') }}</label>
        <TfoSelect v-model:value="selectedVM" :options="vmOptions" :placeholder="t('monitoring.infra.filter.allVms')" size="small" class="filter-select" multiple clearable filterable max-tag-count="responsive" />
      </div>
    </div>
  </TfoFilterSection>
</template>

<!--
  No <style> block: the filter-layout classes (.filter-row, .filter-item,
  .filter-select, .filter-buttons, .current-filter-status, …) are provided by the
  GLOBAL stylesheet @/platform/styles/components/_tfo-filter-layout (loaded in
  main.ts), so they apply identically here and everywhere else.
-->
