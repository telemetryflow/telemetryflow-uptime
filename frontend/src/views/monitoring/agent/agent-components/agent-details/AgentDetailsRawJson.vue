<script setup lang="ts">
// Raw JSON section of AgentDetailsPanel — canonical TfoRawJsonSection standard.
// The component owns BOTH the framed "Raw JSON" header (label) and the
// "View Raw JSON" toggle (title); it renders identically on full pages and
// inside teleported drawers.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { AgentInfo } from "@/types/agent";

const props = defineProps<{
  agent: AgentInfo;
}>();
const { t } = useI18n();

const rawData = computed<Record<string, unknown>>(
  () => props.agent as unknown as Record<string, unknown>,
);
</script>

<template>
  <TfoRawJsonSection
    :data="rawData"
    :label="t('monitoring.agent.rawAgentData')"
    :title="t('monitoring.agent.viewRawJson')"
    icon="code"
    :default-open="false"
    class="tfo-rawjson-section detail-section"
  />
</template>
