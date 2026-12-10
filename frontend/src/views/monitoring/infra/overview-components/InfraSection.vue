<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue';
import TfoStatCard from '@/platform/components/cards/TfoStatCard.vue';

const { t } = useI18n();

defineProps<{
  totalVMs: number;
  runningVMs: number;
  stoppedVMs: number;
  totalCPU: number;
  timeRangeSuffix: string;
  badgeCount: number;
  badgeLabel: string;
  badgeColor: string;
}>();

const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.infra.overview.infraSummary')"
    icon="carbon:bare-metal-server"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span
        class="section-badge"
        :class="`badge-${badgeColor}`"
      ><span class="badge-number">{{ badgeCount }}</span> {{ badgeLabel }}</span>
    </template>

    <div class="stats-grid">
      <TfoStatCard
        size="small"
        :label="t('monitoring.infra.overview.infra.totalVms')"
        :value="totalVMs"
        icon="carbon:virtual-machine"
      />
      <TfoStatCard
        size="small"
        accent="success"
        :label="t('monitoring.infra.overview.infra.runningVms')"
        :value="runningVMs"
        icon="carbon:play-filled"
        value-color="#22c55e"
      />
      <TfoStatCard
        size="small"
        accent="error"
        :label="t('monitoring.infra.overview.infra.stoppedVms')"
        :value="stoppedVMs"
        icon="carbon:warning"
        value-color="#ef4444"
      />
      <TfoStatCard
        size="small"
        accent="primary"
        :label="t('monitoring.infra.overview.infra.totalCpuCores')"
        :value="`${totalCPU} cores`"
        icon="carbon:chip"
        value-color="#6366f1"
      />
    </div>
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/infra/overview-components/InfraSection.scss"></style>
