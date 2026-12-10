<script setup lang="ts">
// Device health donut + top bandwidth consumers row.
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import { TfoHealthDonut, TfoTopListCard } from "@/platform";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import type { OverviewTopItem } from "../useNetworkOverviewData";

const { t } = useI18n();
const collapsed = ref(false);

interface HealthSegment {
  label: string;
  value: number;
  color: string;
}

interface Props {
  segments: HealthSegment[];
  bandwidthItems: OverviewTopItem[];
  loading?: boolean;
}
defineProps<Props>();

const emit = defineEmits<{
  "segment-click": [label: string];
  "talker-click": [];
}>();
</script>

<template>
  <TfoSectionCard
    :title="t('network.overview.health.sectionTitle')"
    icon="carbon:network-4"
    accent="primary"
    v-model:collapsed="collapsed"
  >
  <div class="grid grid--2">
    <TfoHealthDonut
      :title="t('network.overview.health.deviceHealth')"
      icon="carbon:network-4"
      :segments="segments"
      :loading="loading"
      :total-label="t('network.overview.health.devices')"
      @segment-click="(seg) => emit('segment-click', seg.label)"
    />
    <TfoTopListCard
      :title="t('network.overview.health.topBandwidth')"
      icon="carbon:arrows-vertical"
      :items="bandwidthItems"
      :loading="loading"
      :empty-text="t('network.overview.health.noFlowData')"
      @item-click="() => emit('talker-click')"
    />
  </div>
  </TfoSectionCard>
</template>
