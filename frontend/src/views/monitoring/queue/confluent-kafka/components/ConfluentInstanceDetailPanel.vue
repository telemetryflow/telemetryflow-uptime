<script setup lang="ts">
// ConfluentInstanceDetailPanel — right-side detail drawer (TfoDetailPanel
// shell) for a single Confluent Kafka cluster. Real data via useConfluentDetail:
// latest metric points feed the #stats strip, the composable's ECharts options
// power the 240px mini charts (query metadata exposed collapsed below each
// chart), and the raw instance payload backs TfoRawJsonSection via
// ConfluentDetailEvents.
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { TfoButton, TfoIcon, TfoStatCard } from "@/platform";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { useConfluentDetail } from "../useConfluentDetail";
import ConfluentDetailMeta from "./ConfluentDetailMeta.vue";
import ConfluentDetailCharts from "./ConfluentDetailCharts.vue";
import ConfluentDetailTables from "./ConfluentDetailTables.vue";
import ConfluentDetailEvents from "./ConfluentDetailEvents.vue";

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
  throughputOption,
  lagOption,
  latencyOption,
  events,
  latestValues,
  metaItems,
} = useConfluentDetail(idRef);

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
    :subtitle="t('monitoring.queue.confluent.detailSubtitle')"
    icon="carbon:message-queue"
    :loading="loading"
  >
    <template
      v-if="instance"
      #stats
    >
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.kafka.brokers')"
        :value="latestValues.brokers"
        icon="carbon:bare-metal-server"
        value-color="#0d9488"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.topics')"
        :value="latestValues.topics"
        icon="carbon:categories"
        value-color="#3b82f6"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.partitions')"
        :value="latestValues.partitions"
        icon="carbon:partition-auto"
        value-color="#06b6d4"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.consumerLag')"
        :value="latestValues.consumerLag"
        icon="carbon:timer"
        :value-color="latestValues.consumerLag > 0 ? 'var(--warning)' : '#16a34a'"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.messagesInPerSec')"
        :value="latestValues.messagesInPerSec"
        icon="carbon:flash"
        value-color="#16a34a"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.messagesOutPerSec')"
        :value="latestValues.messagesOutPerSec"
        icon="carbon:arrow-up"
        value-color="#0d9488"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.requestLatency')"
        :value="latestValues.requestLatencyMs"
        icon="carbon:time"
        value-color="#f59e0b"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.confluent.connectConnectors')"
        :value="latestValues.connectConnectors"
        icon="carbon:connect"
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
        <span>{{ t('monitoring.queue.confluent.detail.statusBanner', { status: instance.status }) }}</span>
      </div>

      <!-- Instance metadata — parity with the full-page view and Cache panel. -->
      <ConfluentDetailMeta :items="metaItems" />

      <ConfluentDetailCharts
        :throughput-option="throughputOption"
        :lag-option="lagOption"
        :latency-option="latencyOption"
        :loading="loading"
      />

      <ConfluentDetailTables
        :topics="topics"
        :loading="loading"
      />

      <ConfluentDetailEvents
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
