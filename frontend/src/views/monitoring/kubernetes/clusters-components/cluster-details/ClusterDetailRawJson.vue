<script setup lang="ts">
// Raw JSON section of ClusterDetailDrawer — canonical TfoRawJsonSection: the
// framed "Raw JSON" header (label) + collapsible "View Raw JSON" toggle (title),
// replacing the hand-rolled .section-label + TfoRawJson pattern.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";

const props = defineProps<{
  cluster: Record<string, unknown> | null;
}>();

const rawData = computed<Record<string, unknown>>(
  () => (props.cluster ?? {}) as Record<string, unknown>,
);
const { t } = useI18n();
</script>

<template>
  <TfoRawJsonSection
    :data="rawData"
    :label="t('monitoring.kubernetes.clusters.rawJsonTitle')"
    :title="t('monitoring.kubernetes.shared.viewRawJson')"
    icon="code"
    :default-open="false"
    class="tfo-rawjson-section detail-section"
  />
</template>

<style
  scoped
  lang="scss"
  src="@/styles/sfc/views/monitoring/kubernetes/clusters-components/ClusterDetailDrawer.scss"
></style>
