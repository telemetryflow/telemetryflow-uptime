<script setup lang="ts">
import { useI18n } from "vue-i18n";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { useKafkaDetail, statusVariant } from "./useKafkaDetail";
import {
  KafkaDetailStatRow,
  KafkaDetailMeta,
  KafkaDetailCharts,
  KafkaDetailTables,
  KafkaDetailEvents,
} from "./components";

const {
  instanceId,
  loading,
  instance,
  topics,
  events,
  throughputOption,
  lagOption,
  latencyOption,
  metaItems,
  topicColumns,
  latestValues,
  goBack,
} = useKafkaDetail();

const { t } = useI18n();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="instance?.displayName ?? instanceId"
      icon="simple-icons:apachekafka"
    >
      <template #actions>
        <TfoBadge
          v-if="instance"
          :variant="statusVariant(instance.status)"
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

    <KafkaDetailStatRow :values="latestValues" />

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
  </div>
</template>
