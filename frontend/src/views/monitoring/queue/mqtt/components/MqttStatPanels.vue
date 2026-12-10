<script setup lang="ts">
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import type { MqttBrokerSummary } from "@/api/queue-mqtt";
import { useI18n } from "vue-i18n";

withDefaults(defineProps<{ summary: MqttBrokerSummary | null }>(), {
  summary: null,
});

const { t } = useI18n();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      :label="t('monitoring.queue.shared.connections')"
      :value="summary?.connections ?? 0"
      icon="carbon:connect"
      accent="primary"
      format="compact"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.messagesInPerSec')"
      :value="summary?.messagesPerSec ?? 0"
      icon="carbon:arrow-down"
      accent="success"
      format="compact"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.topics')"
      :value="summary?.topics ?? 0"
      icon="carbon:categories"
      accent="info"
      format="number"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.subscriptions')"
      :value="summary?.subscriptions ?? 0"
      icon="carbon:group"
      accent="primary"
      format="compact"
    />
    <TfoStatCard
      :label="t('monitoring.queue.mqtt.retainedMessages')"
      :value="summary?.retainedMessages ?? 0"
      icon="carbon:save"
      accent="info"
      format="compact"
    />
    <TfoStatCard
      :label="t('monitoring.queue.mqtt.sessions')"
      :value="summary?.sessions ?? 0"
      icon="carbon:session"
      accent="success"
      format="compact"
    />
    <TfoStatCard
      :label="t('monitoring.queue.mqtt.bytesInPerSec')"
      :value="summary?.bytesInPerSec ?? 0"
      icon="carbon:arrow-down"
      accent="warning"
      format="bytes"
    />
    <TfoStatCard
      :label="t('monitoring.queue.mqtt.bytesOutPerSec')"
      :value="summary?.bytesOutPerSec ?? 0"
      icon="carbon:arrow-up"
      accent="warning"
      format="bytes"
    />
  </div>
</template>
