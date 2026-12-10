<script setup lang="ts">
// KafkaDetailStatRow — 4-card KPI strip for the Kafka instance detail page.
// Derived from the same real detail data (useKafkaDetail latestValues) that
// powers the right-panel drawer's #stats strip.
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import { useI18n } from "vue-i18n";

defineProps<{
  values: {
    brokers: number;
    topics: number;
    partitions: number;
    consumerLag: number;
    messagesInPerSec: number;
    requestLatencyMs: number;
    bytesInPerSec: number;
    underReplicatedPartitions: number;
  };
}>();

const { t } = useI18n();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      :label="t('monitoring.queue.kafka.brokers')"
      :value="values.brokers"
      icon="carbon:bare-metal-server"
      accent="primary"
      format="number"
      value-color="#0d9488"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.topics')"
      :value="values.topics"
      icon="carbon:categories"
      accent="info"
      format="number"
      value-color="#3b82f6"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.partitions')"
      :value="values.partitions"
      icon="carbon:partition-auto"
      accent="info"
      format="number"
      value-color="#06b6d4"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.consumerLag')"
      :value="values.consumerLag"
      icon="carbon:timer"
      accent="warning"
      format="compact"
      :value-color="values.consumerLag > 0 ? '#f97316' : '#16a34a'"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.messagesInPerSec')"
      :value="values.messagesInPerSec"
      icon="carbon:arrow-down"
      accent="success"
      format="compact"
      value-color="#16a34a"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.bytesInPerSec')"
      :value="values.bytesInPerSec"
      icon="carbon:data-base"
      accent="info"
      format="compact"
      value-color="#8b5cf6"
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
      :label="t('monitoring.queue.kafka.underReplicated')"
      :value="values.underReplicatedPartitions"
      icon="carbon:warning-alt"
      :accent="values.underReplicatedPartitions > 0 ? 'error' : 'success'"
      format="number"
      :value-color="values.underReplicatedPartitions > 0 ? '#ef4444' : '#16a34a'"
    />
  </div>
</template>
