<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { TfoPageHeader, TfoBadge, TfoButton, TfoIcon, TfoSpinner } from "@/platform";
import { useConfluentDetail } from "./useConfluentDetail";

const { t } = useI18n();
import {
  ConfluentDetailStatRow,
  ConfluentDetailMeta,
  ConfluentDetailCharts,
  ConfluentDetailTables,
  ConfluentDetailEvents,
} from "./components";

const {
  instanceId,
  loading,
  instance,
  topics,
  statusVariant,
  metaItems,
  throughputOption,
  lagOption,
  latencyOption,
  latestValues,
  events,
  goBack,
} = useConfluentDetail();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="instance?.displayName ?? instanceId"
      :subtitle="t('monitoring.queue.confluent.detailSubtitle')"
      icon="carbon:message-queue"
    >
      <template #actions>
        <TfoBadge
          v-if="instance"
          :variant="statusVariant"
        >
          {{ instance.status }}
        </TfoBadge>
        <TfoBadge
          v-if="instance?.brokerCount"
          variant="default"
        >
          {{ t('monitoring.queue.kafka.brokersCount', { n: instance.brokerCount }) }}
        </TfoBadge>
        <TfoBadge
          v-if="instance?.replicationFactor"
          variant="info"
        >
          {{ t('monitoring.queue.shared.rfLabel', { n: instance.replicationFactor }) }}
        </TfoBadge>
        <TfoButton
          variant="ghost"
          size="sm"
          :aria-label="t('common.back')"
          :title="t('common.back')"
          @click="goBack"
        >
          <template #icon-left>
            <TfoIcon
              icon="carbon:arrow-left"
              :size="14"
            />
          </template>
          {{ t('common.back') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <TfoSpinner v-if="loading" />
    <template v-else>
      <ConfluentDetailStatRow :values="latestValues" />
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
  </div>
</template>
