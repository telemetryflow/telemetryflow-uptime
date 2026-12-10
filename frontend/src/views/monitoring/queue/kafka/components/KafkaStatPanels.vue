<script setup lang="ts">
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import type { KafkaClusterSummary } from "@/api/queue-kafka";
import { useI18n } from "vue-i18n";

withDefaults(defineProps<{ summary: KafkaClusterSummary | null }>(), {
  summary: null,
});

const { t } = useI18n();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      :label="t('monitoring.queue.kafka.brokers')"
      :value="summary?.brokers ?? 0"
      icon="carbon:bare-metal-server"
      accent="primary"
      format="number"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.topics')"
      :value="summary?.topics ?? 0"
      icon="carbon:categories"
      accent="info"
      format="number"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.partitions')"
      :value="summary?.partitions ?? 0"
      icon="carbon:partition-auto"
      accent="info"
      format="number"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.messagesInPerSec')"
      :value="summary?.messagesInPerSec ?? 0"
      icon="carbon:arrow-down"
      accent="success"
      format="compact"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.messagesOutPerSec')"
      :value="summary?.messagesOutPerSec ?? 0"
      icon="carbon:arrow-up"
      accent="success"
      format="compact"
    />
    <TfoStatCard
      :label="t('monitoring.queue.kafka.totalConsumerLag')"
      :value="summary?.totalConsumerLag ?? 0"
      icon="carbon:timer"
      accent="warning"
      format="compact"
    />
    <TfoStatCard
      :label="t('monitoring.queue.kafka.underReplicated')"
      :value="summary?.underReplicatedPartitions ?? 0"
      icon="carbon:warning-alt"
      accent="error"
      format="number"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.consumerGroups')"
      :value="summary?.consumerGroups ?? 0"
      icon="carbon:group"
      accent="primary"
      format="number"
    />
  </div>
</template>
