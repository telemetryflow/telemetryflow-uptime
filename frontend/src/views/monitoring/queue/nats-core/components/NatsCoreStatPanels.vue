<script setup lang="ts">
import { TfoStatCard } from "@/platform";
import { useI18n } from "vue-i18n";
import type { NatsCoreClusterSummary } from "@/api/queue-nats-core";

interface Props {
  summary: NatsCoreClusterSummary | null;
  loading?: boolean;
}
const props = withDefaults(defineProps<Props>(), { loading: false });
const { t } = useI18n();
const s = () => props.summary;
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard :label="t('monitoring.queue.shared.servers')" :value="s()?.servers ?? 0" icon="carbon:bare-metal-server" accent="primary" format="number" />
    <TfoStatCard :label="t('monitoring.queue.shared.connections')" :value="s()?.connections ?? 0" icon="carbon:connection-two-way" accent="info" format="compact" />
    <TfoStatCard :label="t('monitoring.queue.natsCore.messagesPerSecSpaced')" :value="s()?.messagesPerSec ?? 0" icon="carbon:flash" accent="success" value-color="var(--success)" format="compact" />
    <TfoStatCard :label="t('monitoring.queue.shared.slowConsumers')" :value="s()?.slowConsumers ?? 0" icon="carbon:warning-alt" :accent="(s()?.slowConsumers ?? 0) > 0 ? 'error' : 'default'" format="number" />
    <TfoStatCard :label="t('monitoring.queue.shared.subscriptions')" :value="s()?.subscriptions ?? 0" icon="carbon:radio" accent="warning" format="compact" />
    <TfoStatCard :label="t('monitoring.queue.shared.connsPerServer')" :value="((s()?.connections ?? 0) / (s()?.servers || 1)).toFixed(1)" icon="carbon:network-2" accent="info" format="none" />
    <TfoStatCard :label="t('monitoring.queue.shared.subsPerServer')" :value="((s()?.subscriptions ?? 0) / (s()?.servers || 1)).toFixed(1)" icon="carbon:tree-view" accent="primary" format="none" />
    <TfoStatCard :label="t('monitoring.queue.shared.msgsPerConn')" :value="((s()?.messagesPerSec ?? 0) / (s()?.connections || 1)).toFixed(1)" icon="carbon:data-share" accent="success" format="none" />
  </div>
</template>
