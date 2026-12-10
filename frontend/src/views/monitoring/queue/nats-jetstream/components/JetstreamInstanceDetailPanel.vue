<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// JetstreamInstanceDetailPanel — right-side detail drawer (TfoDetailPanel
// shell) for a single NATS JetStream instance. Real data via
// useNatsJetstreamDetail: latest metric points feed the #stats strip, the
// composable's ECharts options power the 240px mini charts (query metadata
// exposed collapsed below each chart), and the raw instance payload backs
// TfoRawJsonSection.
import { computed, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import {
  TfoButton,
  TfoChartPanel,
  TfoHistoryTimelineEvents,
  TfoIcon,
  TfoSectionLabel,
  TfoStatCard,
} from "@/platform";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import { useLayoutStore } from "@/platform/stores/layout";
import { useNatsJetstreamDetail } from "../useNatsJetstreamDetail";
import JetstreamDetailMeta from "./JetstreamDetailMeta.vue";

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
  events,
  messagesOption,
  bytesOption,
  pendingOption,
  ackOption,
  latestValues,
  metaItems,
} = useNatsJetstreamDetail(idRef);

const chartsCollapsed = ref(false);

const rawJsonData = computed<Record<string, unknown>>(
  () => (instance.value ?? {}) as unknown as Record<string, unknown>,
);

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
    :subtitle="t('monitoring.queue.natsJetstream.detail.subtitle')"
    icon="simple-icons:natsdotio"
    :loading="loading"
  >
    <template v-if="instance" #stats>
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.streams')"
        :value="latestValues.streams"
        icon="carbon:data-base"
        value-color="#0d9488"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.colConsumers')"
        :value="latestValues.consumers"
        icon="carbon:user-multiple"
        value-color="#3b82f6"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.messages')"
        :value="latestValues.messages"
        icon="carbon:email"
        value-color="#06b6d4"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.storage')"
        :value="latestValues.storageBytes"
        icon="carbon:save"
        format="bytes"
        value-color="#8b5cf6"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.jetstream.pendingMessages')"
        :value="latestValues.pendingMessages"
        icon="carbon:hourglass"
        :value-color="latestValues.pendingMessages > 0 ? 'var(--warning)' : '#16a34a'"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.apiRate')"
        :value="latestValues.apiRate"
        icon="carbon:api"
        value-color="#16a34a"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.ackRate')"
        :value="latestValues.ackRate"
        icon="carbon:checkmark-outline"
        value-color="#0d9488"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.servers')"
        :value="latestValues.servers"
        icon="carbon:bare-metal-server"
        value-color="#3b82f6"
      />
    </template>

    <template v-if="instance">
      <div class="status-banner" :class="bannerClass" :style="bannerStyle">
        <TfoIcon icon="carbon:pulse" :size="16" />
        <span>{{ t('monitoring.queue.natsJetstream.detail.statusBanner', { status: instance.status }) }}</span>
      </div>

      <!-- Instance metadata — parity with the full-page view and Cache panel. -->
      <JetstreamDetailMeta :items="metaItems" />

      <TfoSectionCard
        :title="t('monitoring.queue.shared.metrics')"
        icon="carbon:chart-line"
        v-model:collapsed="chartsCollapsed"
      >
        <div class="grid grid--2">
        <TfoChartPanel
          widget-id="NTJ10006"
          signal="metrics"
          icon="carbon:data-base"
          unit="msg"
          :title="t('monitoring.queue.jetstream.messagesStored')"
          :subtitle="t('monitoring.queue.natsJetstream.detail.messagesSub')"
          :description="t('monitoring.queue.natsJetstream.detail.messagesDesc')"
          :height="CHART_HEIGHT_MINI"
          :option="messagesOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="NTJ10007"
          signal="metrics"
          icon="carbon:save"
          unit="B"
          :title="t('monitoring.queue.jetstream.bytesStored')"
          :subtitle="t('monitoring.queue.natsJetstream.detail.bytesSub')"
          :description="t('monitoring.queue.natsJetstream.detail.bytesDesc')"
          :height="CHART_HEIGHT_MINI"
          :option="bytesOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="NTJ10008"
          signal="metrics"
          icon="carbon:timer"
          unit="msg"
          :title="t('monitoring.queue.jetstream.pendingMessages')"
          :subtitle="t('monitoring.queue.natsJetstream.detail.pendingSub')"
          :description="t('monitoring.queue.natsJetstream.detail.pendingDesc')"
          :height="CHART_HEIGHT_MINI"
          :option="pendingOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="NTJ10009"
          signal="metrics"
          icon="carbon:checkmark-outline"
          unit="ack/s"
          :title="t('monitoring.queue.jetstream.ackPerSec')"
          :subtitle="t('monitoring.queue.natsJetstream.detail.ackSub')"
          :description="t('monitoring.queue.natsJetstream.detail.ackDesc')"
          :height="CHART_HEIGHT_MINI"
          :option="ackOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        </div>
      </TfoSectionCard>

      <TfoSectionLabel
        :label="t('monitoring.queue.shared.events')"
        icon="carbon:event-schedule"
        :count="events.length"
      />
      <TfoHistoryTimelineEvents
        :events="events"
        :empty-text="t('monitoring.queue.natsJetstream.detail.noEvents')"
      />

      <TfoRawJsonSection
        :data="rawJsonData"
        :label="t('monitoring.queue.shared.instanceJson')"
        :title="t('common.viewRawJson')"
        icon="code"
        :default-open="false"
        class="tfo-rawjson-section detail-section"
      />
    </template>

    <template v-if="instance" #foot>
      <TfoButton variant="ghost" size="sm" @click="emit('close')">
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>
