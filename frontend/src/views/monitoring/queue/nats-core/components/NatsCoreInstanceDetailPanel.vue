<script setup lang="ts">
import { CHART_HEIGHT_MINI } from "@/constants/graph-styles";
// NatsCoreInstanceDetailPanel — right-side detail drawer (TfoDetailPanel shell)
// for a single NATS Core instance. Real data via useNatsCoreDetail: latest
// metric points feed the #stats strip, the composable's ECharts options power
// the 240px mini charts (query metadata exposed collapsed below each chart),
// and the raw instance payload backs TfoRawJsonSection.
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
import { useNatsCoreDetail } from "../useNatsCoreDetail";
import NatsCoreDetailMeta from "./NatsCoreDetailMeta.vue";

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
  connectionsOption,
  messagesOption,
  subscriptionsOption,
  slowConsumersOption,
  latestValues,
  metaItems,
} = useNatsCoreDetail(idRef);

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
    :subtitle="t('monitoring.queue.natsCore.detail.subtitle')"
    icon="simple-icons:natsdotio"
    :loading="loading"
  >
    <template v-if="instance" #stats>
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.connections')"
        :value="latestValues.connections"
        icon="carbon:connection-two-way"
        value-color="#0d9488"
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
        :label="t('monitoring.queue.shared.messagesIn')"
        :value="latestValues.messagesInPerSec"
        icon="carbon:arrow-down"
        value-color="#16a34a"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.messagesOut')"
        :value="latestValues.messagesOutPerSec"
        icon="carbon:arrow-up"
        value-color="#0d9488"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.slowConsumers')"
        :value="latestValues.slowConsumers"
        icon="carbon:warning-alt"
        :value-color="latestValues.slowConsumers > 0 ? 'var(--warning)' : '#16a34a'"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.servers')"
        :value="latestValues.servers"
        icon="carbon:bare-metal-server"
        value-color="#06b6d4"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.bytesReceived')"
        :value="latestValues.bytesReceived"
        icon="carbon:download"
        value-color="#8b5cf6"
      />
      <TfoStatCard
        size="small"
        :label="t('monitoring.queue.shared.bytesSent')"
        :value="latestValues.bytesSent"
        icon="carbon:upload"
        value-color="#3b82f6"
      />
    </template>

    <template v-if="instance">
      <div class="status-banner" :class="bannerClass" :style="bannerStyle">
        <TfoIcon icon="carbon:pulse" :size="16" />
        <span>{{ t('monitoring.queue.natsCore.detail.statusBanner', { status: instance.status }) }}</span>
      </div>

      <!-- Instance metadata — parity with the full-page view and Cache panel. -->
      <TfoSectionLabel
        :label="t('monitoring.queue.shared.instanceMetadata')"
        icon="carbon:information"
      />
      <NatsCoreDetailMeta :items="metaItems" />

      <TfoSectionCard
        :title="t('monitoring.queue.shared.metrics')"
        icon="carbon:chart-line"
        v-model:collapsed="chartsCollapsed"
      >
        <div class="grid grid--2">
        <TfoChartPanel
          widget-id="NTC10013"
          signal="metrics"
          icon="carbon:connection-two-way"
          :title="t('monitoring.queue.shared.connections')"
          :subtitle="t('monitoring.queue.natsCore.connectionsSub')"
          :description="t('monitoring.queue.natsCore.connectionsDesc')"
          :height="CHART_HEIGHT_MINI"
          :option="connectionsOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="NTC10014"
          signal="metrics"
          icon="carbon:flash"
          unit="msg/s"
          :title="t('monitoring.queue.natsCore.messagesInOut')"
          :subtitle="t('monitoring.queue.natsCore.messagesInOutSub')"
          :description="t('monitoring.queue.natsCore.messagesInOutDesc')"
          :height="CHART_HEIGHT_MINI"
          :option="messagesOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="NTC10015"
          signal="metrics"
          icon="carbon:radio"
          :title="t('monitoring.queue.shared.subscriptions')"
          :subtitle="t('monitoring.queue.natsCore.subscriptionsSub')"
          :description="t('monitoring.queue.natsCore.subscriptionsDesc')"
          :height="CHART_HEIGHT_MINI"
          :option="subscriptionsOption"
          :loading="loading"
          show-query-bar
          :query-collapsed="true"
        />
        <TfoChartPanel
          widget-id="NTC10016"
          signal="metrics"
          icon="carbon:warning-alt"
          :title="t('monitoring.queue.shared.slowConsumers')"
          :subtitle="t('monitoring.queue.natsCore.detail.slowSub')"
          :description="t('monitoring.queue.natsCore.detail.slowDesc')"
          :height="CHART_HEIGHT_MINI"
          :option="slowConsumersOption"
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
        :empty-text="t('monitoring.queue.natsCore.detail.noEvents')"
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
