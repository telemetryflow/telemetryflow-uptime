<script setup lang="ts">
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import TfoSectionCard from '@/platform/components/cards/TfoSectionCard.vue';
import TfoStatCard from '@/platform/components/cards/TfoStatCard.vue';

const { t } = useI18n();

defineProps<{
  totalAgents: number;
  onlineAgents: number;
  offlineAgents: number;
  warningAgents: number;
  timeRangeSuffix: string;
  badgeCount: number;
  badgeLabel: string;
  badgeColor: string;
}>();

const emit = defineEmits<{
  (e: 'navigate'): void;
}>();

const collapsed = ref(false);
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.infra.overview.agentSummary')"
    icon="carbon:ai-results"
    v-model:collapsed="collapsed"
  >
    <template #actions>
      <span
        class="section-badge"
        :class="`badge-${badgeColor}`"
      ><span class="badge-number">{{ badgeCount }}</span> {{ badgeLabel }}</span>
      <n-button
        text
        size="small"
        class="navigate-btn"
        @click.stop="emit('navigate')"
      >
        <template #icon>
          <TfoIcon icon="carbon:arrow-right" />
        </template>
      </n-button>
    </template>

    <div class="stats-grid">
      <TfoStatCard
        size="small"
        :label="t('monitoring.infra.overview.agent.total')"
        :value="totalAgents"
        icon="carbon:ai-results"
      />
      <TfoStatCard
        size="small"
        accent="success"
        :label="t('monitoring.infra.overview.agent.online')"
        :value="onlineAgents"
        icon="carbon:checkmark-filled"
        value-color="#22c55e"
      />
      <TfoStatCard
        size="small"
        accent="error"
        :label="t('monitoring.infra.overview.agent.offline')"
        :value="offlineAgents"
        icon="carbon:close-filled"
        value-color="#ef4444"
      />
      <TfoStatCard
        size="small"
        accent="warning"
        :label="t('monitoring.infra.overview.agent.warning')"
        :value="warningAgents"
        icon="carbon:warning-filled"
        value-color="#f59e0b"
      />
    </div>
  </TfoSectionCard>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/infra/overview-components/AgentSection.scss"></style>
