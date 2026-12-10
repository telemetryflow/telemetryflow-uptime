<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { TfoPageHeader, TfoBadge, TfoButton, TfoIcon, TfoSpinner } from "@/platform";
import { useRabbitmqDetail } from "./useRabbitmqDetail";

const { t } = useI18n();
import {
  RabbitmqDetailStatRow,
  RabbitmqDetailMeta,
  RabbitmqDetailCharts,
  RabbitmqDetailTables,
  RabbitmqDetailEvents,
} from "./components";

const {
  instanceId,
  loading,
  instance,
  queues,
  depthOption,
  rateOption,
  memoryOption,
  metaItems,
  latestValues,
  events,
  statusVariant,
  goBack,
} = useRabbitmqDetail();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="instance?.displayName ?? instanceId"
      :subtitle="instance ? `${instance.host}:${instance.port}` : ''"
      icon="simple-icons:rabbitmq"
    >
      <template #actions>
        <TfoBadge :variant="statusVariant">
          {{ instance?.status ?? "unknown" }}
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

    <TfoSpinner v-if="loading" />
    <template v-else>
      <RabbitmqDetailStatRow :values="latestValues" />
      <RabbitmqDetailMeta :items="metaItems" />
      <RabbitmqDetailCharts
        :depth-option="depthOption"
        :rate-option="rateOption"
        :memory-option="memoryOption"
        :loading="loading"
      />
      <RabbitmqDetailTables
        :queues="queues"
        :loading="loading"
      />
      <RabbitmqDetailEvents
        :events="events"
        :instance="instance"
      />
    </template>
  </div>
</template>
