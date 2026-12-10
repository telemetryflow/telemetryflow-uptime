<script setup lang="ts">
// Critical-state alert strip for the Network Overview page.
import { useI18n } from "vue-i18n";
import { NButton } from "naive-ui";
import { TfoSeverityBanner, TfoIcon } from "@/platform";

const { t } = useI18n();

interface Props {
  count: number;
  title: string;
  description?: string;
}
defineProps<Props>();

const emit = defineEmits<{ "view-devices": []; "view-traps": [] }>();
</script>

<template>
  <TfoSeverityBanner severity="critical" :title="title" :description="description" :count="count">
    <template #actions>
      <NButton size="small" ghost @click="emit('view-traps')">
        <template #icon><TfoIcon icon="carbon:notification" /></template>
        {{ t('network.overview.banner.alarms') }}
      </NButton>
      <NButton size="small" type="error" ghost @click="emit('view-devices')">
        <template #icon><TfoIcon icon="carbon:magnify" /></template>
        {{ t('network.overview.banner.investigate') }}
      </NButton>
    </template>
  </TfoSeverityBanner>
</template>
