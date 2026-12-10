<script setup lang="ts">
import { TfoSectionCard, TfoKeyValueGrid } from "@/platform";
import type { KeyValueItem } from "@/platform/components/data/TfoKeyValueGrid.vue";
import { useI18n } from "vue-i18n";

defineProps<{ items: KeyValueItem[] }>();

const { t } = useI18n();
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.queue.shared.instanceMetadata')"
    icon="carbon:information"
  >
    <TfoKeyValueGrid :items="items" :columns="3" />
  </TfoSectionCard>
</template>
