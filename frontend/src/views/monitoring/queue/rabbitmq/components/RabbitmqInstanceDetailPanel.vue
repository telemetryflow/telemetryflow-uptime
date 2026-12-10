<script setup lang="ts">
// RabbitmqInstanceDetailPanel — right-side detail drawer (TfoDetailPanel
// shell) for a single RabbitMQ instance. Real data via useRabbitmqDetail:
// latest metric points feed the #stats strip, the composable's ECharts
// options power the 240px mini charts (query metadata exposed collapsed below
// each chart), and the raw instance payload backs TfoRawJsonSection via
// RabbitmqDetailEvents.
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { TfoButton, TfoIcon, TfoStatCard } from "@/platform";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { useRabbitmqDetail } from "../useRabbitmqDetail";
import RabbitmqDetailMeta from "./RabbitmqDetailMeta.vue";
import RabbitmqDetailCharts from "./RabbitmqDetailCharts.vue";
import RabbitmqDetailTables from "./RabbitmqDetailTables.vue";
import RabbitmqDetailEvents from "./RabbitmqDetailEvents.vue";

const props = defineProps<{ instanceId: string | null }>();
const emit = defineEmits<{ close: [] }>();

const { t } = useI18n();
const layoutStore = useLayoutStore();

const show = computed(() => props.instanceId !== null);
watch(show, (v) => layoutStore.toggleDetailPanel(v), { immediate: true });
watch(
  () => layoutStore.detailPanelOpen,
  (v) => {
    if (!v && show.value) emit("close");
  },
);

const idRef = computed(() => props.instanceId ?? undefined);
const {
  loading,
  instance,
  queues,
  depthOption,
  rateOption,
  memoryOption,
  events,
  latestValues,
  metaItems,
} = useRabbitmqDetail(idRef);

const bannerClass = computed(() => {
  switch (instance.value?.status) {
    case "healthy":
      return "is-success";
    case "degraded":
      return "is-warning";
    case "unreachable":
      return "is-error";
    default:
      return "is-info";
  }
});

// `is-warning` has no global tint — supply the semantic warning colors inline.
const bannerStyle = computed(() =>
  instance.value?.status === "degraded"
    ? {
        background: "var(--tfo-warning-bg)",
        color: "var(--tfo-warning)",
        borderColor: "var(--tfo-warning)",
      }
    : undefined,
);
</script>

<template>
  <TfoDetailPanel
    :title="instance?.displayName ?? instanceId ?? ''"
    :subtitle="t('monitoring.queue.rabbitmq.detail.subtitle')"
    icon="simple-icons:rabbitmq"
    :loading="loading"
  >
    <template
      v-if="instance"
      #stats
    >
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.queues')"
        :value="latestValues.queues"
        icon="carbon:list"
        value-color="#0d9488"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.messagesReady')"
        :value="latestValues.messagesReady"
        icon="carbon:inbox"
        value-color="#3b82f6"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.messagesUnacked')"
        :value="latestValues.messagesUnacked"
        icon="carbon:warning-alt"
        :value-color="latestValues.messagesUnacked > 0 ? 'var(--warning)' : '#16a34a'"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.publishRate')"
        :value="latestValues.publishRate"
        icon="carbon:data-transfer"
        value-color="#16a34a"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.deliverRate')"
        :value="latestValues.deliverRate"
        icon="carbon:checkmark-outline"
        value-color="#0d9488"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.colConsumers')"
        :value="latestValues.consumers"
        icon="carbon:group"
        value-color="#06b6d4"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.connections')"
        :value="latestValues.connections"
        icon="carbon:plug"
        value-color="#3b82f6"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.memoryUsed')"
        :value="latestValues.memoryUsed"
        icon="carbon:memory"
        value-color="#8b5cf6"
      />
    </template>

    <template v-if="instance">
      <div
        class="status-banner"
        :class="bannerClass"
        :style="bannerStyle"
      >
        <TfoIcon
          icon="carbon:pulse"
          :size="16"
        />
        <span>{{ t('monitoring.queue.rabbitmq.detail.statusBanner', { status: instance.status }) }}</span>
      </div>

      <!-- Instance metadata — parity with the full-page view and Cache panel. -->
      <RabbitmqDetailMeta :items="metaItems" />

      <RabbitmqDetailCharts
        :depth-option="depthOption"
        :rate-option="rateOption"
        :memory-option="memoryOption"
        :loading="loading"
      />

      <RabbitmqDetailTables
        :queues="queues"
        :loading="loading"
      />

      <RabbitmqDetailEvents
        :events="events"
        :instance="instance"
      />
    </template>

    <template
      v-if="instance"
      #foot
    >
      <TfoButton
        variant="ghost"
        size="sm"
        @click="emit('close')"
      >
        <template #icon-left>
          <TfoIcon
            icon="carbon:close"
            :size="16"
          />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>
