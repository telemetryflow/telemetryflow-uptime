<script setup lang="ts">
// Async-loaded section of InfraVMDetailsPanel — canonical TfoRawJsonSection.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { InfraVirtualMachine } from "@/types/agent";

const props = defineProps<{
  vm: InfraVirtualMachine;
}>();

const { t } = useI18n();

const rawData = computed<Record<string, unknown>>(
  () => props.vm as unknown as Record<string, unknown>,
);
</script>

<template>
  <TfoRawJsonSection
    :data="rawData"
    :label="t('monitoring.infra.detail.rawJsonTitle')"
    :title="t('monitoring.infra.detail.viewRawJson')"
    icon="code"
    :default-open="false"
    class="tfo-rawjson-section detail-section"
  />
</template>
