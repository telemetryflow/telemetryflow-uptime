<script setup lang="ts">
// PubSubInstanceDetailPanel — right-side detail drawer (TfoDetailPanel shell)
// for a single Pub/Sub instance. Real data via usePubSubDetail: latest metric
// points feed the #stats strip, the composable's ECharts options power the
// 240px mini charts (query metadata exposed collapsed below each chart), and
// the raw instance payload backs TfoRawJsonSection via PubSubDetailEvents.
import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { TfoButton, TfoIcon, TfoStatCard } from "@/platform";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { usePubSubDetail } from "../usePubSubDetail";
import PubSubDetailMeta from "./PubSubDetailMeta.vue";
import PubSubDetailCharts from "./PubSubDetailCharts.vue";
import PubSubDetailTables from "./PubSubDetailTables.vue";
import PubSubDetailEvents from "./PubSubDetailEvents.vue";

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
  subscriptions,
  events,
  throughputOption,
  unackedOption,
  latencyOption,
  subscriptionColumns,
  latestValues,
  metaItems,
} = usePubSubDetail(idRef);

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
    :subtitle="t('monitoring.queue.pubsub.detail.subtitle')"
    icon="carbon:cloud"
    :loading="loading"
  >
    <template
      v-if="instance"
      #stats
    >
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.topics')"
        :value="latestValues.topics"
        icon="carbon:categories"
        value-color="#0d9488"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.pubsub.subscriptions')"
        :value="latestValues.subscriptions"
        icon="carbon:group"
        value-color="#3b82f6"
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
        :label="t('monitoring.queue.shared.messagesUnacked')"
        :value="latestValues.unackedMessages"
        icon="carbon:warning-alt"
        :value-color="latestValues.unackedMessages > 0 ? 'var(--warning)' : '#16a34a'"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.pubsub.subscribeRate')"
        :value="latestValues.subscribeRate"
        icon="carbon:checkmark-outline"
        value-color="#0d9488"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.pubsub.deadLetterTopics')"
        :value="latestValues.deadLetterTopics"
        icon="carbon:warning"
        :value-color="latestValues.deadLetterTopics > 0 ? '#ef4444' : '#16a34a'"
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
        :label="t('monitoring.queue.pubsub.avgMessageSize')"
        :value="latestValues.avgMessageSize"
        icon="carbon:document"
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
        <span>{{ t('monitoring.queue.pubsub.detail.statusBanner', { status: instance.status }) }}</span>
      </div>

      <!-- Instance metadata — parity with the full-page view and Cache panel. -->
      <PubSubDetailMeta :items="metaItems" />

      <PubSubDetailCharts
        :throughput-option="throughputOption"
        :unacked-option="unackedOption"
        :latency-option="latencyOption"
        :loading="loading"
      />

      <PubSubDetailTables
        :subscriptions="subscriptions"
        :columns="subscriptionColumns"
        :loading="loading"
      />

      <PubSubDetailEvents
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
