<script setup lang="ts">
// PRTG-style device health grid wrapped in a single TfoSectionCard.
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import { TfoHealthGrid, TfoBadge } from "@/platform";
import type { HealthGridTile } from "@/platform";

defineProps<{
  tiles: HealthGridTile[];
  healthPct: number;
  loading: boolean;
}>();

const emit = defineEmits<{ "tile-click": [id: string] }>();

const { t } = useI18n();
const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    :title="t('network.infrastructure.healthGrid.title')"
    :subtitle="t('network.infrastructure.healthGrid.subtitle')"
    icon="carbon:grid"
    accent="primary"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <TfoBadge variant="success">
        {{ t('network.infrastructure.healthGrid.healthy', { pct: healthPct.toFixed(1) }) }}
      </TfoBadge>
    </template>

    <TfoHealthGrid
      :tiles="tiles"
      :loading="loading"
      :uptime-label="t('network.infrastructure.healthGrid.uptime')"
      :alerts-label="t('network.infrastructure.healthGrid.alerts')"
      :empty-text="t('network.infrastructure.healthGrid.empty')"
      @tile-click="emit('tile-click', $event)"
    >
      <template #legend-up>{{ t('network.infrastructure.status.up') }}</template>
      <template #legend-degraded>{{ t('network.infrastructure.status.degraded') }}</template>
      <template #legend-down>{{ t('network.infrastructure.status.down') }}</template>
      <template #legend-unknown>{{ t('network.infrastructure.status.unknown') }}</template>
    </TfoHealthGrid>
  </TfoSectionCard>
</template>
