<script setup lang="ts">
// PubSubDetailStatRow — 4-card KPI strip for the Pub/Sub instance detail page.
// Derived from the same real detail data (usePubSubDetail latestValues) that
// powers the right-panel drawer's #stats strip.
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import { useI18n } from "vue-i18n";

defineProps<{
  values: {
    topics: number;
    subscriptions: number;
    publishRate: number;
    subscribeRate: number;
    unackedMessages: number;
    deadLetterTopics: number;
    requestLatencyMs: number;
    avgMessageSize: number;
  };
}>();

const { t } = useI18n();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      :label="t('monitoring.queue.shared.topics')"
      :value="values.topics"
      icon="carbon:categories"
      accent="primary"
      format="number"
      value-color="#0d9488"
    />
    <TfoStatCard
      :label="t('monitoring.queue.pubsub.subscriptions')"
      :value="values.subscriptions"
      icon="carbon:group"
      accent="info"
      format="number"
      value-color="#3b82f6"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.publishRate')"
      :value="values.publishRate"
      icon="carbon:data-transfer"
      accent="success"
      format="compact"
      value-color="#16a34a"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.messagesUnacked')"
      :value="values.unackedMessages"
      icon="carbon:warning-alt"
      accent="warning"
      format="compact"
      :value-color="values.unackedMessages > 0 ? '#f97316' : '#16a34a'"
    />
    <TfoStatCard
      :label="t('monitoring.queue.pubsub.subscribeRate')"
      :value="values.subscribeRate"
      icon="carbon:subtract-alt"
      accent="success"
      format="compact"
      value-color="#0d9488"
    />
    <TfoStatCard
      :label="t('monitoring.queue.pubsub.deadLetterTopics')"
      :value="values.deadLetterTopics"
      icon="carbon:email-error"
      :accent="values.deadLetterTopics > 0 ? 'error' : 'success'"
      format="number"
      :value-color="values.deadLetterTopics > 0 ? '#ef4444' : '#16a34a'"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.requestLatency')"
      :value="values.requestLatencyMs"
      icon="carbon:time"
      accent="primary"
      format="number"
      value-color="#f59e0b"
    />
    <TfoStatCard
      :label="t('monitoring.queue.pubsub.avgMessageSize')"
      :value="values.avgMessageSize"
      icon="carbon:document"
      accent="info"
      format="compact"
      value-color="#8b5cf6"
    />
  </div>
</template>
