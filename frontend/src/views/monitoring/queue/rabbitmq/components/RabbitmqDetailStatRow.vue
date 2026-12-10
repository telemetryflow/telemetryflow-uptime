<script setup lang="ts">
// RabbitmqDetailStatRow — 4-card KPI strip for the RabbitMQ instance detail
// page. Derived from the same real detail data (useRabbitmqDetail
// latestValues) that powers the right-panel drawer's #stats strip.
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import { useI18n } from "vue-i18n";

defineProps<{
  values: {
    queues: number;
    messagesReady: number;
    messagesUnacked: number;
    publishRate: number;
    deliverRate: number;
    consumers: number;
    connections: number;
    memoryUsed: number;
  };
}>();

const { t } = useI18n();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      :label="t('monitoring.queue.shared.queues')"
      :value="values.queues"
      icon="carbon:list"
      accent="primary"
      format="number"
      value-color="#0d9488"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.messagesReady')"
      :value="values.messagesReady"
      icon="carbon:inbox"
      accent="warning"
      format="compact"
      value-color="#3b82f6"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.messagesUnacked')"
      :value="values.messagesUnacked"
      icon="carbon:warning-alt"
      accent="error"
      format="compact"
      :value-color="values.messagesUnacked > 0 ? '#f97316' : '#16a34a'"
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
      :label="t('monitoring.queue.shared.deliverRate')"
      :value="values.deliverRate"
      icon="carbon:send-alt"
      accent="success"
      format="compact"
      value-color="#0d9488"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.colConsumers')"
      :value="values.consumers"
      icon="carbon:user-multiple"
      accent="info"
      format="number"
      value-color="#06b6d4"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.connections')"
      :value="values.connections"
      icon="carbon:plug"
      accent="info"
      format="number"
      value-color="#3b82f6"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.memoryUsed')"
      :value="values.memoryUsed"
      icon="carbon:memory"
      accent="primary"
      format="compact"
      value-color="#8b5cf6"
    />
  </div>
</template>
