<script setup lang="ts">
import { useI18n } from "vue-i18n";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { useMqttDetail, statusVariant } from "./useMqttDetail";
import {
  MqttDetailStatRow,
  MqttDetailMeta,
  MqttDetailCharts,
  MqttDetailTables,
  MqttDetailEvents,
} from "./components";

const {
  instanceId,
  loading,
  instance,
  topics,
  events,
  throughputOption,
  connectionsOption,
  bytesOption,
  metaItems,
  topicColumns,
  latestValues,
  goBack,
} = useMqttDetail();

const { t } = useI18n();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="instance?.displayName ?? instanceId"
      icon="simple-icons:eclipsemosquitto"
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
          {{ t('monitoring.queue.rabbitmq.nodesCount', { n: instance.brokerCount }) }}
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

    <MqttDetailStatRow :values="latestValues" />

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
  </div>
</template>
