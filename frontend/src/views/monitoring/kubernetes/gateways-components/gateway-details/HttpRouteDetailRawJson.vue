<script setup lang="ts">
// Raw JSON section of HttpRouteDetailDrawer — canonical TfoRawJsonSection:
// framed "Raw JSON" header (label) + collapsible "View Raw JSON" toggle (title).
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { K8sHttpRoute } from "@/api/kubernetes";

const props = defineProps<{
  route: K8sHttpRoute;
}>();

const rawData = computed<Record<string, unknown>>(
  () => props.route as unknown as Record<string, unknown>,
);
const { t } = useI18n();
</script>

<template>
  <TfoRawJsonSection
    :data="rawData"
    :label="t('monitoring.kubernetes.httproutes.rawJsonTitle')"
    :title="t('monitoring.kubernetes.shared.viewRawJson')"
    icon="code"
    :default-open="false"
    class="tfo-rawjson-section detail-section"
  />
</template>
