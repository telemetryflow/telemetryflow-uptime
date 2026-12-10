<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { TfoHistoryTimelineEvents } from "@/platform";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { TimelineEvent } from "@/platform";
import type { NatsCoreInstance } from "@/api/queue-nats-core";

const { t } = useI18n();

defineProps<{ events: TimelineEvent[]; instance: NatsCoreInstance | null }>();
</script>

<template>
  <div class="grid grid--2">
    <TfoHistoryTimelineEvents
      :events="events"
      :title="t('monitoring.queue.shared.events')"
      :empty-text="t('monitoring.queue.natsCore.detail.noEvents')"
    />
    <TfoRawJsonSection
      v-if="instance"
      :data="instance as unknown as Record<string, unknown>"
      :label="t('monitoring.queue.shared.instanceJson')"
      :title="t('common.viewRawJson')"
      icon="code"
      :default-open="false"
      class="tfo-rawjson-section detail-section"
    />
  </div>
</template>
