<script setup lang="ts">
// Raw JSON section of StatusPageDetailPanel — canonical TfoRawJsonSection.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { StatusPage } from "@/types/statuspage";

const props = defineProps<{
  statusPage: StatusPage;
}>();
const { t } = useI18n();

const rawData = computed<Record<string, unknown>>(
  () => props.statusPage as unknown as Record<string, unknown>,
);
</script>

<template>
  <TfoRawJsonSection
    :data="rawData"
    :label="t('monitoring.statusPage.rawJsonTitle')"
    :title="t('monitoring.statusPage.viewRawJson')"
    icon="code"
    :default-open="false"
    class="tfo-rawjson-section detail-section"
  />
</template>
