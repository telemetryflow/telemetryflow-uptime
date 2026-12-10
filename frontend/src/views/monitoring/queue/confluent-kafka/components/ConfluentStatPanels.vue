<script setup lang="ts">
import { TfoStatCard } from "@/platform";
import { useI18n } from "vue-i18n";

interface Props {
  values: Record<string, number>;
}
defineProps<Props>();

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
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.topics')"
      :value="values.topics"
      icon="carbon:collapse-categories"
      accent="info"
      format="number"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.partitions')"
      :value="values.partitions"
      icon="carbon:partition-auto"
      accent="info"
      format="number"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.messagesInPerSec')"
      :value="values.messagesInPerSec"
      icon="carbon:flash"
      accent="success"
      format="compact"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.consumerLag')"
      :value="values.totalConsumerLag"
      icon="carbon:timer"
      accent="warning"
      format="compact"
    />
    <TfoStatCard
      :label="t('monitoring.queue.confluent.underReplicated')"
      :value="values.underReplicatedPartitions"
      icon="carbon:warning-alt"
      :accent="values.underReplicatedPartitions > 0 ? 'error' : 'success'"
      format="number"
    />
    <TfoStatCard
      :label="t('monitoring.queue.confluent.schemaSubjects')"
      :value="values.schemaRegistryCount"
      icon="carbon:data-base"
      accent="info"
      format="number"
    />
    <TfoStatCard
      :label="t('monitoring.queue.confluent.connectConnectors')"
      :value="values.connectConnectors"
      icon="carbon:plug"
      accent="primary"
      format="number"
    />
  </div>
</template>
