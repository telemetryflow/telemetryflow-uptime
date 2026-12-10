<script setup lang="ts">
// Shared Kubernetes filter section for ALL k8s monitoring pages. Structurally
// identical to the Infra Monitoring filter (InfraVmFilterSection): a
// TfoFilterSection with a count badge + Apply/Reset in #actions, an applied-
// filter status row, and a provider/region/cluster/… select grid in the body.
// All state is store-backed (useKubernetesStore); the page only declares which
// `fields` to show and listens for apply/reset. This is the single source of
// truth so every k8s page's filter looks and behaves the same.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NButton, NTag } from "naive-ui";
import { TfoFilterSection, TfoIcon, TfoBadge, TfoSelect } from "@/platform";
import { useKubernetesStore } from "@/store";

type FieldKey =
  | "provider"
  | "region"
  | "cluster"
  | "namespace"
  | "node"
  | "deployment"
  | "pod"
  | "pv";

const props = withDefaults(
  defineProps<{
    /** Which selects to render, left→right. Defaults to provider/region/cluster. */
    fields?: FieldKey[];
    /** Optional count badge (filtered / total). Omit to hide the badge. */
    filteredCount?: number;
    totalCount?: number;
  }>(),
  {
    fields: () => ["provider", "region", "cluster"],
    filteredCount: undefined,
    totalCount: undefined,
  },
);

const emit = defineEmits<{ apply: []; reset: [] }>();

const { t } = useI18n();
const store = useKubernetesStore();

// ── Field registry: getter/setter + options list + icon + i18n keys ──────────
interface FieldDef {
  value: string;
  set: (v: string) => void;
  options: { label: string; value: string }[];
  icon: string;
  label: string;
  placeholder: string;
}

const fieldMap = computed<Record<FieldKey, FieldDef>>(() => {
  const fo = store.filterOptions;
  const opt = (list: { label: string; value: string }[]) =>
    Array.isArray(list) ? list : [];
  return {
    provider: {
      value: store.selectedProvider,
      set: (v) => store.setProvider(v),
      options: opt(fo.providers),
      icon: "cloud",
      label: t("monitoring.kubernetes.shared.provider"),
      placeholder: t("monitoring.kubernetes.shared.allProviders"),
    },
    region: {
      value: store.selectedRegionId,
      set: (v) => store.setRegion(v),
      options: opt(fo.regions),
      icon: "location",
      label: t("monitoring.kubernetes.shared.region"),
      placeholder: t("monitoring.kubernetes.shared.allRegions"),
    },
    cluster: {
      value: store.selectedClusterId,
      set: (v) => store.setCluster(v),
      options: opt(fo.clusters),
      icon: "kubernetes",
      label: t("monitoring.kubernetes.shared.cluster"),
      placeholder: t("monitoring.kubernetes.shared.allClusters"),
    },
    namespace: {
      value: store.selectedNamespace,
      set: (v) => store.setNamespace(v),
      options: opt(fo.namespaces),
      icon: "container-registry",
      label: t("monitoring.kubernetes.shared.namespace"),
      placeholder: t("monitoring.kubernetes.shared.allNamespaces"),
    },
    node: {
      value: store.selectedNode,
      set: (v) => store.setNode(v),
      options: opt(fo.nodes),
      icon: "bare-metal-server",
      label: t("monitoring.kubernetes.shared.node"),
      placeholder: t("monitoring.kubernetes.shared.allNodes"),
    },
    deployment: {
      value: store.selectedDeployment,
      set: (v) => store.setDeployment(v),
      options: opt(fo.deployments),
      icon: "deployment-pattern",
      label: t("monitoring.kubernetes.shared.deployment"),
      placeholder: t("monitoring.kubernetes.shared.allDeployments"),
    },
    pod: {
      value: store.selectedPod,
      set: (v) => store.setPod(v),
      options: opt(fo.pods),
      icon: "container-software",
      label: t("monitoring.kubernetes.shared.pod"),
      placeholder: t("monitoring.kubernetes.shared.allPods"),
    },
    pv: {
      value: store.selectedPV,
      set: (v) => store.setPV(v),
      options: opt(fo.pvs),
      icon: "data-volume",
      label: t("monitoring.kubernetes.shared.pv"),
      placeholder: t("monitoring.kubernetes.shared.allPvs"),
    },
  };
});

const visibleFields = computed(() =>
  props.fields.map((k) => ({ key: k, ...fieldMap.value[k] })),
);

function onFieldChange(key: FieldKey, value: string | null) {
  fieldMap.value[key].set(value ?? "");
}

const showCount = computed(
  () => props.filteredCount !== undefined && props.totalCount !== undefined,
);

// Applied-filter labels for the "Showing" status row (only set filters).
const appliedFilterLabels = computed(() =>
  visibleFields.value
    .filter((f) => f.value)
    .map((f) => {
      const opt = f.options.find((o) => o.value === f.value);
      return opt?.label ?? f.value;
    }),
);
</script>

<template>
  <TfoFilterSection :title="t('monitoring.kubernetes.shared.filters')" icon="filter" collapsible>
    <template #actions>
      <TfoBadge v-if="showCount" :variant="(filteredCount ?? 0) > 0 ? 'success' : 'error'">
        <span class="badge-number">{{ filteredCount }}</span>
        / {{ totalCount }}
      </TfoBadge>
      <div class="filter-buttons">
        <NButton type="primary" size="small" @click="emit('apply')">
          <template #icon><TfoIcon icon="carbon:checkmark" /></template>
          {{ t('common.apply') }}
        </NButton>
        <NButton ghost size="small" class="filter-btn-ghost" @click="emit('reset')">
          <template #icon><TfoIcon icon="carbon:restart" /></template>
          {{ t('monitoring.kubernetes.shared.reset') }}
        </NButton>
      </div>
    </template>

    <div v-if="appliedFilterLabels.length > 0" class="current-filter-status">
      <span class="filter-status-label">{{ t('monitoring.kubernetes.shared.showing') }}</span>
      <NTag
        v-for="(label, idx) in appliedFilterLabels"
        :key="idx"
        :bordered="false"
        size="small"
        type="info"
      >
        {{ label }}
      </NTag>
    </div>

    <div class="filter-row">
      <div v-for="f in visibleFields" :key="f.key" class="filter-item">
        <label class="filter-label">
          <TfoIcon :icon="f.icon" /> {{ f.label }}
        </label>
        <TfoSelect
          :value="f.value || null"
          :options="f.options"
          :placeholder="f.placeholder"
          size="small"
          class="filter-select"
          clearable
          filterable
          @update:value="(v: string | null) => onFieldChange(f.key, v)"
        />
      </div>
      <!-- Page-specific extra filters injected into the SAME filter row -->
      <slot name="extra" />
    </div>
  </TfoFilterSection>
</template>

<!--
  No <style> block: the filter-layout classes (.filter-row, .filter-item,
  .filter-select, .filter-buttons, .current-filter-status, …) come from the
  GLOBAL stylesheet @/platform/styles/components/_tfo-filter-layout (main.ts),
  so this matches the Infra filter pixel-for-pixel.
-->
