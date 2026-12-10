<script setup lang="ts">
import { ref } from "vue";
import { TfoHistoryTimelineEvents } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { TimelineEvent } from "@/platform";
import type { ConfluentKafkaInstance } from "@/api/queue-confluent-kafka";
import { useI18n } from "vue-i18n";

interface Props {
  events: TimelineEvent[];
  instance: ConfluentKafkaInstance | null;
}
defineProps<Props>();

const { t } = useI18n();
const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    v-model:collapsed="collapsed"
    :title="t('monitoring.queue.shared.eventsTitle')"
    icon="carbon:event-schedule"
  >
    <div class="grid grid--2">
      <TfoHistoryTimelineEvents
        :events="events"
        :empty-text="t('monitoring.queue.shared.noEvents')"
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
