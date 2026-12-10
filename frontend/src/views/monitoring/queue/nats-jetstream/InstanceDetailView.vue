<script setup lang="ts">
import { useI18n } from "vue-i18n";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { useNatsJetstreamDetail, statusVariant } from "./useNatsJetstreamDetail";
import {
  JetstreamDetailMeta,
  JetstreamDetailCharts,
  JetstreamDetailTables,
  JetstreamDetailEvents,
} from "./components";

const {
  instanceId,
  loading,
  instance,
  streams,
  consumers,
  events,
  metaItems,
  messagesOption,
  bytesOption,
  pendingOption,
  ackOption,
  streamsOption,
  streamColumns,
  consumerColumns,
  goBack,
} = useNatsJetstreamDetail();

const { t } = useI18n();
</script>

<template>
  <div class="page">
    <TfoPageHeader :title="instance?.displayName ?? instanceId" icon="simple-icons:natsdotio">
      <template #actions>
        <TfoBadge v-if="instance" :variant="statusVariant(instance.status)">{{ instance.status }}</TfoBadge>
        <TfoBadge v-if="instance?.version" variant="default">{{ instance.version }}</TfoBadge>
        <TfoBadge variant="info">{{ t('monitoring.queue.jetstream.jetstreamBadge') }}</TfoBadge>
        <TfoBadge v-if="instance?.brokerCount" variant="default">{{ t('monitoring.queue.natsJetstream.detail.serversCount', { n: instance.brokerCount }) }}</TfoBadge>
        <TfoButton variant="ghost" size="sm" @click="goBack">
          <TfoIcon icon="carbon:arrow-left" :size="14" />{{ t('common.back') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <JetstreamDetailMeta :items="metaItems" />

    <JetstreamDetailCharts
      :messages-option="messagesOption"
      :bytes-option="bytesOption"
      :pending-option="pendingOption"
      :ack-option="ackOption"
      :streams-option="streamsOption"
      :loading="loading"
    />

    <JetstreamDetailTables
      :streams="streams"
      :consumers="consumers"
      :stream-columns="streamColumns"
      :consumer-columns="consumerColumns"
      :loading="loading"
    />

    <JetstreamDetailEvents :events="events" :instance="instance" />
  </div>
</template>
