<script setup lang="ts">
// AlertsTopSources — Datadog-style "noisiest sources" ranked list. Click a row
// to filter the alerts table by that source.
import { useI18n } from "vue-i18n";
import { TfoTopListCard } from "@/platform";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";

defineProps<{ items: TopListItem[]; loading?: boolean }>();
const emit = defineEmits<{ "item-click": [item: TopListItem] }>();

const { t } = useI18n();
</script>

<template>
  <TfoTopListCard
    :title="t('alerts.sources.title')"
    icon="carbon:flash"
    :items="items"
    :loading="loading"
    :empty-text="t('alerts.sources.empty')"
    @item-click="(item) => emit('item-click', item)"
  />
</template>
