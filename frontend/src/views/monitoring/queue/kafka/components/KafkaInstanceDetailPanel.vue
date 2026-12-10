<script setup lang="ts">
// KafkaInstanceDetailPanel — right-side detail drawer (TfoDetailPanel shell)
// for a single Kafka instance. Real data via useKafkaDetail: latest metric
// points feed the #stats strip, the composable's ECharts options power the
// 240px mini charts (query metadata exposed collapsed below each chart), and
// the raw instance payload backs TfoRawJsonSection via KafkaDetailEvents.
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { TfoButton, TfoIcon, TfoStatCard } from "@/platform";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { useKafkaDetail } from "../useKafkaDetail";
import KafkaDetailMeta from "./KafkaDetailMeta.vue";
import KafkaDetailCharts from "./KafkaDetailCharts.vue";
import KafkaDetailTables from "./KafkaDetailTables.vue";
import KafkaDetailEvents from "./KafkaDetailEvents.vue";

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
  lagOption,
  latencyOption,
  topicColumns,
  latestValues,
  metaItems,
} = useKafkaDetail(idRef);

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
    :subtitle="t('monitoring.queue.kafka.detail.subtitle')"
    icon="simple-icons:apachekafka"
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
        :label="t('monitoring.queue.shared.bytesInPerSec')"
        :value="latestValues.bytesInPerSec"
        icon="carbon:data-base"
        value-color="#8b5cf6"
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
        :label="t('monitoring.queue.kafka.underReplicated')"
        :value="latestValues.underReplicatedPartitions"
        icon="carbon:warning-alt"
        :value-color="latestValues.underReplicatedPartitions > 0 ? 'var(--error)' : '#16a34a'"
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
        <span>{{ t('monitoring.queue.kafka.detail.statusBanner', { status: instance.status }) }}</span>
      </div>

      <!-- Instance metadata (host/port/version/brokers/…) — parity with the
           full-page detail view and the Cache right-panel. -->
      <KafkaDetailMeta :items="metaItems" />

      <KafkaDetailCharts
        :throughput-option="throughputOption"
        :lag-option="lagOption"
        :latency-option="latencyOption"
        :loading="loading"
      />

      <KafkaDetailTables
        :topics="topics"
        :columns="topicColumns"
        :loading="loading"
      />

      <KafkaDetailEvents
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
