<script setup lang="ts">
// Raw JSON section of ClusterEventDetailDrawer — canonical TfoRawJsonSection:
// framed "Raw JSON" header (label) + collapsible "View Raw JSON" toggle (title).
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { ClusterEventRow } from "../ClusterEventDetailDrawer.vue";

const props = defineProps<{
  event: ClusterEventRow;
}>();

const rawData = computed<Record<string, unknown>>(
  () => props.event as unknown as Record<string, unknown>,
);
const { t } = useI18n();
</script>

<template>
  <TfoRawJsonSection
    :data="rawData"
    :label="t('monitoring.kubernetes.clusterEvents.rawJsonTitle')"
    :title="t('monitoring.kubernetes.shared.viewRawJson')"
    icon="code"
    :default-open="false"
    class="tfo-rawjson-section detail-section"
  />
</template>
