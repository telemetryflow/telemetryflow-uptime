<script setup lang="ts">
import { TfoStatCard } from "@/platform";
import { useI18n } from "vue-i18n";
import { formatBytes } from "@/utils/format";
import type { JetStreamClusterSummary } from "@/api/queue-nats-jetstream";

const props = defineProps<{
  summary: JetStreamClusterSummary | null;
  loading?: boolean;
}>();

const { t } = useI18n();

const val = (k: keyof JetStreamClusterSummary): number => props.summary?.[k] ?? 0;
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard :label="t('monitoring.queue.shared.servers')" :value="val('servers')" icon="carbon:bare-metal-server" accent="info" />
    <TfoStatCard :label="t('monitoring.queue.shared.streams')" :value="val('streams')" icon="carbon:data-base" accent="primary" />
    <TfoStatCard :label="t('monitoring.queue.shared.colConsumers')" :value="val('consumers')" icon="carbon:user-multiple" accent="info" />
    <TfoStatCard :label="t('monitoring.queue.shared.messages')" :value="val('messages')" icon="carbon:email" accent="success" format="compact" />
    <TfoStatCard :label="t('monitoring.queue.shared.storage')" :value="val('storageBytes')" icon="carbon:save" accent="default" format="bytes" />
    <TfoStatCard
      :label="t('monitoring.queue.shared.slowConsumers')"
      :value="val('slowConsumers')"
      icon="carbon:warning-alt"
      :accent="val('slowConsumers') > 0 ? 'warning' : 'success'"
    />
    <TfoStatCard :label="t('monitoring.queue.shared.msgsPerStream')" :value="(val('messages') / (val('streams') || 1)).toFixed(1)" icon="carbon:data-share" accent="primary" format="none" />
    <TfoStatCard :label="t('monitoring.queue.shared.storagePerStream')" :value="formatBytes(val('storageBytes') / (val('streams') || 1))" icon="carbon:save-series" accent="default" format="none" />
  </div>
</template>
