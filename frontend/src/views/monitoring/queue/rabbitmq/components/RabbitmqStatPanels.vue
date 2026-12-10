<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoStatCard } from "@/platform";
import type { RabbitmqClusterSummary } from "@/api/queue-rabbitmq";

const props = defineProps<{ summary: RabbitmqClusterSummary | null }>();

const { t } = useI18n();

const cards = computed(() => {
  const s = props.summary;
  return [
    { label: t("monitoring.queue.rabbitmq.nodes"), value: s?.nodes ?? 0, icon: "carbon:bare-metal-server", accent: "primary" as const, format: "number" as const },
    { label: t("monitoring.queue.shared.queues"), value: s?.queues ?? 0, icon: "carbon:list", accent: "info" as const, format: "number" as const },
    { label: t("monitoring.queue.shared.messagesReady"), value: s?.messagesReady ?? 0, icon: "carbon:inbox", accent: "success" as const, format: "compact" as const },
    { label: t("monitoring.queue.shared.messagesUnacked"), value: s?.messagesUnacked ?? 0, icon: "carbon:warning-alt", accent: "warning" as const, format: "compact" as const },
    { label: t("monitoring.queue.shared.publishRate"), value: s?.publishRate ?? 0, icon: "carbon:arrow-up-right", accent: "primary" as const, format: "compact" as const },
    { label: t("monitoring.queue.shared.deliverRate"), value: s?.deliverRate ?? 0, icon: "carbon:arrow-down-right", accent: "success" as const, format: "compact" as const },
    { label: t("monitoring.queue.shared.colConsumers"), value: s?.consumers ?? 0, icon: "carbon:user-multiple", accent: "info" as const, format: "number" as const },
    { label: t("monitoring.queue.shared.messages"), value: (s?.messagesReady ?? 0) + (s?.messagesUnacked ?? 0), icon: "carbon:email", accent: "primary" as const, format: "compact" as const },
  ];
});
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      v-for="c in cards"
      :key="c.label"
      :label="c.label"
      :value="c.value"
      :icon="c.icon"
      :accent="c.accent"
      :format="c.format"
    />
  </div>
</template>
