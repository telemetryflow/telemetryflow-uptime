<script setup lang="ts">
import { ref } from "vue";
import { TfoHistoryTimelineEvents } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import type { TimelineEvent } from "@/platform";
import type { RabbitmqInstance } from "@/api/queue-rabbitmq";
import { useI18n } from "vue-i18n";

defineProps<{ events: TimelineEvent[]; instance: RabbitmqInstance | null }>();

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
