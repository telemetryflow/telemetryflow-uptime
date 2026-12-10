<script setup lang="ts">
import { TfoTopListCard } from "@/platform";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";
import { useI18n } from "vue-i18n";

defineProps<{
  topStreams: TopListItem[];
  loading?: boolean;
}>();

const emit = defineEmits<{ "stream-click": [name: string] }>();

const { t } = useI18n();
</script>

<template>
  <TfoTopListCard
    :title="t('monitoring.queue.jetstream.topStreams')"
    icon="carbon:data-base"
    :items="topStreams"
    :loading="loading"
    :empty-text="t('monitoring.queue.jetstream.noStreams')"
    @item-click="(item) => emit('stream-click', item.label)"
  />
</template>
