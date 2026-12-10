<script setup lang="ts">
// Raw JSON section of DeploymentDetailDrawer — canonical TfoRawJsonSection:
// framed "Raw JSON" header (label) + collapsible "View Raw JSON" toggle (title).
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";

const props = defineProps<{
  deployment: Record<string, unknown> | null;
}>();

const rawData = computed<Record<string, unknown>>(
  () => (props.deployment ?? {}) as Record<string, unknown>,
);
const { t } = useI18n();
</script>

<template>
  <TfoRawJsonSection
    :data="rawData"
    :label="t('monitoring.kubernetes.deployment.rawJsonTitle')"
    :title="t('monitoring.kubernetes.shared.viewRawJson')"
    icon="code"
    :default-open="false"
    class="tfo-rawjson-section detail-section"
  />
</template>

<style
  scoped
  lang="scss"
  src="@/styles/sfc/views/monitoring/kubernetes/deployment-components/DeploymentDetailDrawer.scss"
></style>
