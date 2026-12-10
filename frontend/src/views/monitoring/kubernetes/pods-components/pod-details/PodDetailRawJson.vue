<script setup lang="ts">
// Raw JSON section of PodDetailDrawer — canonical TfoRawJsonSection
// (framed "Raw JSON" header + collapsible "View Raw JSON" toggle + copy).
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { PodTableData } from "../../usePodsData";

const props = defineProps<{
  pod: PodTableData;
}>();

const rawData = computed<Record<string, unknown>>(
  () => props.pod as unknown as Record<string, unknown>,
);
const { t } = useI18n();
</script>

<template>
  <TfoRawJsonSection
    :data="rawData"
    :label="t('monitoring.kubernetes.pods.rawJsonTitle')"
    :title="t('monitoring.kubernetes.shared.viewRawJson')"
    icon="code"
    :default-open="false"
    class="tfo-rawjson-section detail-section"
  />
</template>
