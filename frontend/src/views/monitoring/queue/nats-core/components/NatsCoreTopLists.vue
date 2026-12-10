<script setup lang="ts">
import { TfoTopListCard } from "@/platform";
import type { TopListItem } from "@/platform/components/data/TfoTopListCard.vue";
import { useI18n } from "vue-i18n";

interface Props {
  items: TopListItem[];
  loading?: boolean;
}
withDefaults(defineProps<Props>(), { loading: false });

const { t } = useI18n();
</script>

<template>
  <TfoTopListCard
    :title="t('monitoring.queue.natsCore.topSubjects')"
    icon="carbon:flow"
    :items="items"
    :loading="loading"
    :empty-text="t('monitoring.queue.natsCore.noSubjectTraffic')"
  />
</template>
