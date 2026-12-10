<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { TfoHistoryTimelineEvents } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { TimelineEvent } from "@/platform";
import type { NatsJetStreamInstance } from "@/api/queue-nats-jetstream";

const { t } = useI18n();

defineProps<{ events: TimelineEvent[]; instance: NatsJetStreamInstance | null }>();
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.queue.natsJetstream.detail.eventsTitle')"
    icon="carbon:event-schedule"
  >
    <div class="grid grid--2">
      <TfoHistoryTimelineEvents
        :events="events"
        :empty-text="t('monitoring.queue.natsJetstream.detail.noEvents')"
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
  </TfoSectionCard>
</template>
