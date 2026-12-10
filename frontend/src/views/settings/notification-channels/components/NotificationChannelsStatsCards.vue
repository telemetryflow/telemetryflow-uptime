<script setup lang="ts">
import { useI18n } from "vue-i18n";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import { useNotificationChannelsState } from "../useNotificationChannelsState";

const { t } = useI18n();
const state = useNotificationChannelsState();
</script>

<template>
  <div class="grid grid--stats">
    <TfoStatCard
      icon="carbon:notification"
      accent="primary"
      value-color="#6366f1"
      :label="t('settings.notifications.stats.total')"
      :value="state.totalChannels"
    />
    <TfoStatCard
      icon="carbon:checkmark-filled"
      accent="success"
      value-color="#22c55e"
      :label="t('settings.notifications.stats.enabled')"
      :value="state.enabledChannels"
    />
    <TfoStatCard
      icon="carbon:subtract-filled"
      accent="warning"
      value-color="#f59e0b"
      :label="t('settings.notifications.stats.disabled')"
      :value="state.disabledChannels"
    />
    <TfoStatCard
      icon="carbon:star-filled"
      accent="info"
      value-color="#3b82f6"
      :label="t('settings.notifications.stats.defaults')"
      :value="state.defaultChannelIds.length"
    />
  </div>
</template>
