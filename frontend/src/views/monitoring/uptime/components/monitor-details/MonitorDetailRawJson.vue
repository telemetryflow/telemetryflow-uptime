<script setup lang="ts">
// Raw JSON section of MonitorDetailPanel — canonical TfoRawJsonSection.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { Monitor } from "@/types/uptime";

const props = defineProps<{
  monitor: Monitor;
}>();
const { t } = useI18n();

const rawData = computed<Record<string, unknown>>(
  () => props.monitor as unknown as Record<string, unknown>,
);
</script>

<template>
  <TfoRawJsonSection
    :data="rawData"
    :label="t('monitoring.uptime.detail.rawJsonTitle')"
    :title="t('monitoring.uptime.detail.viewRawJson')"
    icon="code"
    :default-open="false"
    class="tfo-rawjson-section detail-section"
  />
</template>
