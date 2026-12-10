<script setup lang="ts">
// Raw JSON section of NetworkPolicyDetailDrawer — canonical TfoRawJsonSection
// (framed "Raw JSON" header + collapsible "View Raw JSON" toggle + copy).
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { NetworkPolicyRow } from "../types";

const props = defineProps<{
  policy: NetworkPolicyRow;
}>();

const rawData = computed<Record<string, unknown>>(
  () => props.policy as unknown as Record<string, unknown>,
);
const { t } = useI18n();
</script>

<template>
  <TfoRawJsonSection
    :data="rawData"
    :label="t('monitoring.kubernetes.networkPolicy.rawJsonTitle')"
    :title="t('monitoring.kubernetes.shared.viewRawJson')"
    icon="code"
    :default-open="false"
    class="tfo-rawjson-section detail-section"
  />
</template>
