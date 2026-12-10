<script setup lang="ts">
import { useI18n } from "vue-i18n";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import TfoBadge from "@/platform/components/badges/TfoBadge.vue";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { useNatsCoreDetail, statusVariant } from "./useNatsCoreDetail";
import {
  NatsCoreDetailMeta,
  NatsCoreDetailCharts,
  NatsCoreDetailTables,
  NatsCoreDetailEvents,
} from "./components";

const {
  instanceId,
  loading,
  instance,
  subjects,
  events,
  metaItems,
  connectionsOption,
  messagesOption,
  bytesOption,
  subscriptionsOption,
  slowConsumersOption,
  goBack,
} = useNatsCoreDetail();

const { t } = useI18n();
</script>

<template>
  <div class="page">
    <TfoPageHeader :title="instance?.displayName ?? instanceId" icon="simple-icons:natsdotio">
      <template #actions>
        <TfoBadge v-if="instance" :variant="statusVariant(instance.status)">{{ instance.status }}</TfoBadge>
        <TfoBadge v-if="instance?.version" variant="default">{{ instance.version }}</TfoBadge>
        <TfoBadge v-if="instance?.brokerCount" variant="info">{{ t('monitoring.queue.natsCore.detail.serversCount', { n: instance.brokerCount }) }}</TfoBadge>
        <TfoButton variant="ghost" size="sm" @click="goBack">
          <TfoIcon icon="carbon:arrow-left" :size="14" />{{ t('common.back') }}
        </TfoButton>
      </template>
    </TfoPageHeader>

    <NatsCoreDetailMeta :items="metaItems" />

    <NatsCoreDetailCharts
      :connections-option="connectionsOption"
      :messages-option="messagesOption"
      :bytes-option="bytesOption"
      :subscriptions-option="subscriptionsOption"
      :slow-consumers-option="slowConsumersOption"
      :loading="loading"
    />

    <NatsCoreDetailTables :subjects="subjects" :loading="loading" />

    <NatsCoreDetailEvents :events="events" :instance="instance" />
  </div>
</template>
