<script setup lang="ts">
import { ref } from "vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoKeyValueGrid from "@/platform/components/data/TfoKeyValueGrid.vue";
import type { KeyValueItem } from "@/platform/components/data/TfoKeyValueGrid.vue";
import { useI18n } from "vue-i18n";

defineProps<{ items: KeyValueItem[] }>();

const { t } = useI18n();
const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    v-model:collapsed="collapsed"
    :title="t('monitoring.queue.shared.instanceMetadata')"
    icon="carbon:information"
  >
    <TfoKeyValueGrid
      :items="items"
      :columns="3"
    />
  </TfoSectionCard>
</template>
