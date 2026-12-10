<script setup lang="ts">
// TopologyControls — view-mode segmented, namespace multi-select, policy-effect
// toggle, kind filter. Wrapped in the global TfoFilterSection.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoFilterSection,
  TfoSegmentedControl,
  TfoSelect,
  TfoSwitch,
  TfoIcon,
  TfoButton,
  type TfoSegmentOption,
} from "@/platform";
import type { SelectOption } from "naive-ui";
import type { TopologyViewMode } from "@/api/kubernetes-topology";

const props = defineProps<{
  viewMode: TopologyViewMode;
  selectedNamespaces: string[];
  showPolicyEffect: boolean;
  kindFilter: string[];
  serviceFilter: string[];
  namespaceOptions: SelectOption[];
  kindOptions: SelectOption[];
  serviceOptions: SelectOption[];
  loading?: boolean;
}>();

const emit = defineEmits<{
  "update:viewMode": [v: TopologyViewMode];
  "update:selectedNamespaces": [v: string[]];
  "update:showPolicyEffect": [v: boolean];
  "update:kindFilter": [v: string[]];
  "update:serviceFilter": [v: string[]];
  apply: [];
  refresh: [];
}>();

const { t } = useI18n();

const viewModeModel = computed<string>({
  get: () => props.viewMode,
  set: (v) => emit("update:viewMode", v as TopologyViewMode),
});

const viewOptions = computed<TfoSegmentOption[]>(() => [
  { value: "resources", label: t("monitoring.kubernetes.topology.viewResources"), icon: "carbon:network-4" },
  { value: "traffic", label: t("monitoring.kubernetes.topology.viewTraffic"), icon: "carbon:traffic-flow" },
]);
</script>

<template>
  <TfoFilterSection :title="t('monitoring.kubernetes.topology.controlsTitle')" icon="carbon:settings-adjust" collapsible>
    <template #actions>
      <div class="filter-buttons">
        <TfoButton variant="primary" size="sm" @click="emit('apply')">
          <template #icon-left><TfoIcon icon="carbon:checkmark" /></template>
          {{ t('common.apply') }}
        </TfoButton>
        <TfoButton
          variant="ghost"
          size="sm"
          :disabled="loading"
          @click="emit('refresh')"
        >
          <template #icon-left><TfoIcon icon="carbon:restart" /></template>
          {{ t('common.refresh') }}
        </TfoButton>
      </div>
    </template>

    <div class="filter-row">
    <div class="filter-item">
      <label class="filter-label">
        <TfoIcon icon="carbon:view" />
        {{ t('monitoring.kubernetes.topology.viewMode') }}
      </label>
      <TfoSegmentedControl v-model="viewModeModel" :options="viewOptions" size="small" />
    </div>

    <div class="filter-item">
      <label class="filter-label">
        <TfoIcon icon="carbon:box" />
        {{ t('monitoring.kubernetes.topology.namespace') }}
      </label>
      <TfoSelect
        :value="selectedNamespaces"
        :options="namespaceOptions"
        :placeholder="t('monitoring.kubernetes.topology.allNamespaces')"
        multiple
        size="small"
        class="filter-select"
        clearable
        filterable
        @update:value="(v: string[]) => emit('update:selectedNamespaces', v)"
      />
    </div>

    <div class="filter-item">
      <label class="filter-label">
        <TfoIcon icon="carbon:load-balancer-application" />
        {{ t('monitoring.kubernetes.topology.service') }}
      </label>
      <TfoSelect
        :value="serviceFilter"
        :options="serviceOptions"
        :placeholder="t('monitoring.kubernetes.topology.allServices')"
        multiple
        size="small"
        class="filter-select"
        clearable
        filterable
        @update:value="(v: string[]) => emit('update:serviceFilter', v)"
      />
    </div>

    <div class="filter-item">
      <label class="filter-label">
        <TfoIcon icon="carbon:cube" />
        {{ t('monitoring.kubernetes.topology.kind') }}
      </label>
      <TfoSelect
        :value="kindFilter"
        :options="kindOptions"
        :placeholder="t('monitoring.kubernetes.topology.allKinds')"
        multiple
        size="small"
        class="filter-select"
        clearable
        filterable
        @update:value="(v: string[]) => emit('update:kindFilter', v)"
      />
    </div>

    <div class="filter-item">
      <label class="filter-label">
        <TfoIcon icon="carbon:security" />
        {{ t('monitoring.kubernetes.topology.policyEffect') }}
      </label>
      <div class="filter-toggle">
        <TfoSwitch
          :value="showPolicyEffect"
          @update:value="(v: boolean) => emit('update:showPolicyEffect', v)"
        />
      </div>
    </div>
    </div>
  </TfoFilterSection>
</template>
