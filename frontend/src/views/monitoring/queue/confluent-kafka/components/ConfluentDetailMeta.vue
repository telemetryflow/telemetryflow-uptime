<script setup lang="ts">
import { ref } from "vue";
import { TfoSectionCard, TfoKeyValueGrid } from "@/platform";
import type { KeyValueItem } from "@/platform/components/data/TfoKeyValueGrid.vue";
import { useI18n } from "vue-i18n";

interface Props {
  items: KeyValueItem[];
}
defineProps<Props>();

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
