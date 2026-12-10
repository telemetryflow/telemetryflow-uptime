<script setup lang="ts">
// Shared "View Raw JSON" section for the Service Map detail panels
// (Service Details + Application Details) — canonical TfoRawJsonSection.
// Keeps its `data: unknown` prop API so parents (ServiceDetailPanel /
// ApplicationDetailPanel) stay untouched.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";

const props = defineProps<{
  // The full raw service/application object to render.
  data: unknown;
}>();

const { t } = useI18n();

const rawData = computed<Record<string, unknown>>(
  () => (props.data ?? {}) as unknown as Record<string, unknown>,
);
</script>

<template>
  <TfoRawJsonSection
    :data="rawData"
    :label="t('monitoring.serviceMap.dg.rawJson')"
    :title="t('common.viewRawJson')"
    icon="code"
    :default-open="false"
    class="tfo-rawjson-section detail-section"
  />
</template>
