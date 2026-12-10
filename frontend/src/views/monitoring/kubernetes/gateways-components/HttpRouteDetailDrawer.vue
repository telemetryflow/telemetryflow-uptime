<script setup lang="ts">
// HttpRouteDetailDrawer — right-side detail panel for a K8s HTTPRoute (Gateway
// API), built on the shared TfoDetailPanel shell (same scheme as PodDetailDrawer).
// Bridges the parent's v-model:show with TfoDetailPanel's layout-store open state.
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { TfoSectionLabel } from "@/platform";
import type { ColorKeyValueRow } from "@/platform";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import { TfoButton } from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import { formatAge } from "@/utils/format";
import type { K8sHttpRoute } from "@/api/kubernetes";

interface Props {
  show: boolean;
  selectedRoute: K8sHttpRoute | null;
}
const props = defineProps<Props>();

const emit = defineEmits<{ "update:show": [value: boolean] }>();

const { t } = useI18n();

// Raw JSON payload for TfoRawJsonSection (widen the typed row to a plain record).
const rawJsonData = computed<Record<string, unknown>>(
  () => (props.selectedRoute ?? {}) as unknown as Record<string, unknown>,
);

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

const routeAge = computed(() => {
  const hr = props.selectedRoute;
  if (!hr) return "-";
  return formatAge(hr.createdAt ?? hr.age ?? "");
});

const ruleCount = computed(() => {
  const hr = props.selectedRoute;
  if (!hr) return 0;
  return hr.ruleCount ?? (hr.rules ?? []).length;
});

const infoRows = computed<ColorKeyValueRow[]>(() => {
  const hr = props.selectedRoute;
  if (!hr) return [];
  return [
    { key: t("monitoring.kubernetes.shared.colName"), value: hr.name, icon: "carbon:tag", iconColor: "#0ea5e9", mono: true },
    { key: t("monitoring.kubernetes.shared.colNamespace"), value: hr.namespace, icon: "carbon:box", iconColor: "#14b8a6" },
    { key: t("monitoring.kubernetes.httproutes.colRules"), value: ruleCount.value, icon: "carbon:rule", iconColor: "#6366f1" },
    { key: t("monitoring.kubernetes.shared.colAge"), value: routeAge.value, icon: "carbon:time", iconColor: "#94a3b8" },
  ];
});

const parentRows = computed<ColorKeyValueRow[]>(() => {
  const p = props.selectedRoute?.parentRefs ?? [];
  return p.map((r, i) => ({
    key: r.name || `#${i + 1}`,
    value: r.sectionName
      ? `${r.namespace ? r.namespace + "/" : ""}${r.name} · ${r.sectionName}`
      : `${r.namespace ? r.namespace + "/" : ""}${r.name}`,
    icon: "carbon:gateway",
    iconColor: "#22c55e",
    mono: true,
  }));
});

const hostnameRows = computed<ColorKeyValueRow[]>(() => {
  const h = props.selectedRoute?.hostnames ?? [];
  if (h.length === 0)
    return [{ key: "*", value: "*", icon: "carbon:link", iconColor: "#0ea5e9", mono: true }];
  return h.map((host, i) => ({
    key: `#${i + 1}`,
    value: host,
    icon: "carbon:link",
    iconColor: "#0ea5e9",
    mono: true,
  }));
});

const ruleRows = computed<ColorKeyValueRow[]>(() => {
  const rules = props.selectedRoute?.rules ?? [];
  return rules.map((rule, i) => {
    const matches = (rule.matches ?? [])
      .map((m) => `${m.method ? m.method + " " : ""}${m.pathType}:${m.pathValue}`)
      .join(", ");
    const backends = (rule.backendRefs ?? [])
      .map((b) => {
        const svc = `${b.name}:${b.port}`;
        return b.weight != null && b.weight !== 100 ? `${svc} (${b.weight}%)` : svc;
      })
      .join(", ");
    return {
      key: t("monitoring.kubernetes.httproutes.ruleLabel", { n: i + 1 }),
      value: `${matches || "-"}  →  ${backends || "-"}`,
      icon: "carbon:rule",
      iconColor: "#8b5cf6",
      mono: true,
    };
  });
});
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="t('monitoring.kubernetes.httproutes.detailTitle')"
    icon="carbon:route"
  >
    <template
      v-if="selectedRoute"
      #stats
    >
      <TfoStatCard
        size="small"
        icon="carbon:rule"
        accent="primary"
        :label="t('monitoring.kubernetes.httproutes.colRules')"
        :value="ruleCount"
      />
      <TfoStatCard
        size="small"
        icon="carbon:link"
        accent="info"
        :label="t('monitoring.kubernetes.httproutes.colHostnames')"
        :value="(selectedRoute.hostnames || []).length"
      />
      <TfoStatCard
        size="small"
        icon="carbon:gateway"
        accent="success"
        :label="t('monitoring.kubernetes.httproutes.colParents')"
        :value="(selectedRoute.parentRefs || []).length"
      />
      <TfoStatCard
        size="small"
        icon="carbon:box"
        accent="warning"
        :label="t('monitoring.kubernetes.shared.colNamespace')"
        :value="selectedRoute.namespace"
      />
    </template>

    <template v-if="selectedRoute">
      <!-- Basic Information -->
      <div class="detail-section">
        <TfoSectionLabel
          icon="carbon:information"
          :label="t('monitoring.kubernetes.shared.basicInformation')"
        />
        <TfoKeyValueColor :rows="infoRows" />
      </div>

      <!-- Parents -->
      <div class="detail-section">
        <TfoSectionLabel
          icon="carbon:gateway"
          :label="t('monitoring.kubernetes.httproutes.parentsSection')"
          :count="parentRows.length"
        />
        <TfoKeyValueColor
          :rows="parentRows"
          :empty-text="t('common.noData')"
        />
      </div>

      <!-- Hostnames -->
      <div class="detail-section">
        <TfoSectionLabel
          icon="carbon:link"
          :label="t('monitoring.kubernetes.httproutes.hostnamesSection')"
          :count="hostnameRows.length"
        />
        <TfoKeyValueColor :rows="hostnameRows" />
      </div>

      <!-- Rules -->
      <div class="detail-section">
        <TfoSectionLabel
          icon="carbon:rule"
          :label="t('monitoring.kubernetes.httproutes.rulesSection')"
          :count="ruleRows.length"
        />
        <TfoKeyValueColor
          :rows="ruleRows"
          :empty-text="t('common.noData')"
        />
      </div>

      <!-- Raw JSON -->
      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('monitoring.kubernetes.shared.rawJson')"
        :title="t('monitoring.kubernetes.shared.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <template
      v-if="selectedRoute"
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
        {{ t("common.close") }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>
