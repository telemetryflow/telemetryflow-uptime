<script setup lang="ts">
import { useI18n } from "vue-i18n";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { usePubSubDetail, statusVariant } from "./usePubSubDetail";
import {
  PubSubDetailStatRow,
  PubSubDetailMeta,
  PubSubDetailCharts,
  PubSubDetailTables,
  PubSubDetailEvents,
} from "./components";

const {
  instanceId,
  loading,
  instance,
  subscriptions,
  events,
  throughputOption,
  unackedOption,
  latencyOption,
  metaItems,
  subscriptionColumns,
  latestValues,
  goBack,
} = usePubSubDetail();

const { t } = useI18n();
</script>

<template>
  <div class="page">
    <TfoPageHeader
      :title="instance?.displayName ?? instanceId"
      icon="carbon:cloud"
    >
      <template #actions>
        <TfoBadge
          v-if="instance"
          :variant="statusVariant(instance.status)"
        >
          {{ instance.status }}
        </TfoBadge>
        <TfoBadge
          v-if="instance?.region"
          variant="info"
        >
          {{ instance.region }}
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

    <PubSubDetailStatRow :values="latestValues" />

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
  </div>
</template>
