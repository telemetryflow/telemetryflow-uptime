<script setup lang="ts">
// MqttDetailStatRow — 4-card KPI strip for the MQTT broker detail page.
// Derived from the same real detail data (useMqttDetail latestValues) that
// powers the right-panel drawer's #stats strip.
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import { useI18n } from "vue-i18n";

defineProps<{
  values: {
    connections: number;
    messagesPerSec: number;
    subscriptions: number;
    topics: number;
    sessions: number;
    retainedMessages: number;
    publishRate: number;
    bytesInPerSec: number;
  };
}>();

const { t } = useI18n();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      :label="t('monitoring.queue.shared.connections')"
      :value="values.connections"
      icon="carbon:connection-two-way"
      accent="primary"
      format="number"
      value-color="#0d9488"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.messagesPerSecSpaced')"
      :value="values.messagesPerSec"
      icon="carbon:flash"
      accent="success"
      format="compact"
      value-color="#16a34a"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.subscriptions')"
      :value="values.subscriptions"
      icon="carbon:radio"
      accent="info"
      format="number"
      value-color="#3b82f6"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.topics')"
      :value="values.topics"
      icon="carbon:categories"
      accent="info"
      format="number"
      value-color="#06b6d4"
    />
    <TfoStatCard
      :label="t('monitoring.queue.mqtt.sessions')"
      :value="values.sessions"
      icon="carbon:user-profile"
      accent="info"
      format="number"
      value-color="#8b5cf6"
    />
    <TfoStatCard
      :label="t('monitoring.queue.mqtt.retainedMessages')"
      :value="values.retainedMessages"
      icon="carbon:bookmark"
      accent="warning"
      format="compact"
      value-color="#f97316"
    />
    <TfoStatCard
      :label="t('monitoring.queue.mqtt.publishRate')"
      :value="values.publishRate"
      icon="carbon:data-transfer"
      accent="success"
      format="compact"
      value-color="#0d9488"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.bytesInPerSec')"
      :value="values.bytesInPerSec"
      icon="carbon:data-base"
      accent="primary"
      format="compact"
      value-color="#8b5cf6"
    />
  </div>
</template>
