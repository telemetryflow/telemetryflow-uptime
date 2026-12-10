<script setup lang="ts">
// MqttInstanceDetailPanel — right-side detail drawer (TfoDetailPanel shell)
// for a single MQTT broker instance. Real data via useMqttDetail: latest
// metric points feed the #stats strip, the composable's ECharts options
// power the 240px mini charts (query metadata exposed collapsed below each
// chart), and the raw instance payload backs TfoRawJsonSection via
// MqttDetailEvents.
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { TfoButton, TfoIcon, TfoStatCard } from "@/platform";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { useMqttDetail } from "../useMqttDetail";
import MqttDetailMeta from "./MqttDetailMeta.vue";
import MqttDetailCharts from "./MqttDetailCharts.vue";
import MqttDetailTables from "./MqttDetailTables.vue";
import MqttDetailEvents from "./MqttDetailEvents.vue";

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
  topics,
  events,
  throughputOption,
  connectionsOption,
  bytesOption,
  topicColumns,
  latestValues,
  metaItems,
} = useMqttDetail(idRef);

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
    :subtitle="t('monitoring.queue.mqtt.detail.subtitle')"
    icon="simple-icons:eclipsemosquitto"
    :loading="loading"
  >
    <template
      v-if="instance"
      #stats
    >
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.connections')"
        :value="latestValues.connections"
        icon="carbon:connection-two-way"
        value-color="#0d9488"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.messagesPerSecSpaced')"
        :value="latestValues.messagesPerSec"
        icon="carbon:flash"
        value-color="#16a34a"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.subscriptions')"
        :value="latestValues.subscriptions"
        icon="carbon:radio"
        value-color="#3b82f6"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.topics')"
        :value="latestValues.topics"
        icon="carbon:categories"
        value-color="#06b6d4"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.mqtt.sessions')"
        :value="latestValues.sessions"
        icon="carbon:user-session"
        value-color="#8b5cf6"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.mqtt.retainedMessages')"
        :value="latestValues.retainedMessages"
        icon="carbon:bookmark"
        value-color="#f97316"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.mqtt.publishRate')"
        :value="latestValues.publishRate"
        icon="carbon:data-transfer"
        value-color="#0d9488"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.bytesInPerSec')"
        :value="latestValues.bytesInPerSec"
        icon="carbon:data-base"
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
        <span>{{ t('monitoring.queue.mqtt.detail.statusBanner', { status: instance.status }) }}</span>
      </div>

      <!-- Instance metadata — parity with the full-page view and Cache panel. -->
      <MqttDetailMeta :items="metaItems" />

      <MqttDetailCharts
        :throughput-option="throughputOption"
        :connections-option="connectionsOption"
        :bytes-option="bytesOption"
        :loading="loading"
      />

      <MqttDetailTables
        :topics="topics"
        :columns="topicColumns"
        :loading="loading"
      />

      <MqttDetailEvents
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
