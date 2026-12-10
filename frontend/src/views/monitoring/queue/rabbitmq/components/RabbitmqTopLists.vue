<script setup lang="ts">
import { TfoTopListCard } from "@/platform";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";
import { useI18n } from "vue-i18n";

defineProps<{ items: TopListItem[]; loading?: boolean }>();

const { t } = useI18n();
</script>

<template>
  <TfoTopListCard
    :title="t('monitoring.queue.rabbitmq.topQueues')"
    icon="carbon:list-numbered"
    color="#f97316"
    :items="items"
    :loading="loading"
    :empty-text="t('monitoring.queue.rabbitmq.noQueues')"
  />
</template>
