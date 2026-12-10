<script setup lang="ts">
import { TfoStatCard } from "@/platform";
import { useI18n } from "vue-i18n";
import type { QueueInventoryStats } from "@/api/queue-inventory";

interface Props {
  stats: QueueInventoryStats | null;
}
const props = defineProps<Props>();

const { t } = useI18n();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      :label="t('monitoring.queue.inventory.totalClusters')"
      :value="props.stats?.total ?? 0"
      icon="carbon:message-queue"
      accent="primary"
      format="number"
    />
    <TfoStatCard
      :label="t('monitoring.queue.kafka.brokers')"
      :value="props.stats?.brokers ?? 0"
      icon="carbon:bare-metal-server"
      accent="info"
      format="number"
    />
    <TfoStatCard
      :label="t('monitoring.queue.inventory.healthy')"
      :value="props.stats?.healthy ?? 0"
      icon="carbon:checkmark-filled"
      accent="success"
      format="number"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.messagesPerSecSpaced')"
      :value="props.stats?.messagesPerSec ?? 0"
      icon="carbon:data-share"
      accent="primary"
      format="compact"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.consumerLag')"
      :value="props.stats?.consumerLag ?? 0"
      icon="carbon:hourglass"
      accent="warning"
      format="compact"
    />
    <TfoStatCard
      :label="t('monitoring.queue.shared.partitions')"
      :value="props.stats?.partitions ?? 0"
      icon="carbon:partition-collection"
      accent="default"
      format="number"
    />
    <TfoStatCard
      :label="t('monitoring.queue.inventory.degraded')"
      :value="props.stats?.degraded ?? 0"
      icon="carbon:warning-alt"
      :accent="(props.stats?.degraded ?? 0) > 0 ? 'warning' : 'default'"
      format="number"
    />
    <TfoStatCard
      :label="t('monitoring.queue.inventory.unreachable')"
      :value="props.stats?.unreachable ?? 0"
      icon="carbon:warning-hex"
      :accent="(props.stats?.unreachable ?? 0) > 0 ? 'error' : 'default'"
      format="number"
    />
  </div>
</template>
