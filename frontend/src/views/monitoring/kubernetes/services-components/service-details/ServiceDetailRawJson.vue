<script setup lang="ts">
// Raw JSON section of ServiceDetailDrawer — canonical TfoRawJsonSection
// (framed "Raw JSON" header + collapsible "View Raw JSON" toggle + copy).
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";

const props = defineProps<{
  service: Record<string, unknown> | null;
}>();

const rawData = computed<Record<string, unknown>>(
  () => (props.service ?? {}) as Record<string, unknown>,
);
const { t } = useI18n();
</script>

<template>
  <TfoRawJsonSection
    :data="rawData"
    :label="t('monitoring.kubernetes.services.rawJsonTitle')"
    :title="t('monitoring.kubernetes.shared.viewRawJson')"
    icon="code"
    :default-open="false"
    class="tfo-rawjson-section detail-section"
  />
</template>
