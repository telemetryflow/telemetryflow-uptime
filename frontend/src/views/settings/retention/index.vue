<script setup lang="ts">
/**
 * Retention Policies View
 * TASK-10: Frontend view for Retention module
 *
 * Features:
 * - List all retention policies
 * - Create/Edit retention policies
 * - View retention statistics
 * - Enforce retention manually
 */

import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import TfoPageHeader from '@/platform/components/layout/TfoPageHeader.vue';
import TfoStatCard from '@/platform/components/cards/TfoStatCard.vue';
import { NButton, NTabs, NTabPane } from "naive-ui";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import RetentionPolicies from "./components/RetentionPolicies.vue";
import StatisticPolicies from "./components/StatisticPolicies.vue";

const { t } = useI18n();

const activeRetentionTab = ref("policies");
const retentionPoliciesRef = ref<InstanceType<typeof RetentionPolicies> | null>(
  null,
);

// ==================== STAT CARDS ====================

const policyStats = ref({
  totalPolicies: 0,
  activePolicies: 0,
  customPolicies: 0,
  archiveEnabled: 0,
});

const statCards = useStatPanelsFromRegistry(
  ["RET20001", "RET20002", "RET20003", "RET20004"],
  {
    RET20001: computed(() => policyStats.value.totalPolicies),
    RET20002: computed(() => policyStats.value.activePolicies),
    RET20003: computed(() => policyStats.value.customPolicies),
    RET20004: computed(() => policyStats.value.archiveEnabled),
  },
  undefined,
  { sizeOverride: "default" },
);

function handleStatsUpdated(stats: typeof policyStats.value) {
  policyStats.value = stats;
}
</script>

<template>
  <div class="page retention-policy-view">
    <!-- Header -->
    <TfoPageHeader
      :title="t('page.settings.retention.title')"
      icon="carbon:rule"
      :subtitle="t('page.settings.retention.subtitle')"
    >
      <template #actions>
        <NButton
          type="primary"
          @click="retentionPoliciesRef?.openCreateModal()"
        >
          <template #icon>
            <TfoIcon icon="carbon:add" />
          </template>
          {{ t('settings.retention.actions.addPolicy') }}
        </NButton>
      </template>
    </TfoPageHeader>

    <!-- Statistics Cards -->
    <div class="grid grid--stats">
      <TfoStatCard
        v-for="stat in statCards"
        :key="stat.title"
        :label="stat.title"
        :value="String(stat.value)"
        :icon="stat.icon"
        :accent="(stat.color as 'primary' | 'success' | 'warning' | 'error' | 'info' | 'default')"
        :value-color="stat.valueColor"
      />
    </div>

    <!-- Tabs -->
    <NTabs
      v-model:value="activeRetentionTab"
      type="segment"
      animated
      class="main-tabs"
    >
      <NTabPane name="policies">
        <template #tab>
          <div class="tab-label">
            <TfoIcon
              icon="carbon:data-backup"
              class="tab-icon"
            />
            <span>{{ t('settings.retention.tabs.policies') }}</span>
          </div>
        </template>
        <RetentionPolicies
          ref="retentionPoliciesRef"
          @stats-updated="handleStatsUpdated"
        />
      </NTabPane>

      <NTabPane name="statistics">
        <template #tab>
          <div class="tab-label">
            <TfoIcon
              icon="carbon:chart-line"
              class="tab-icon"
            />
            <span>{{ t('settings.retention.tabs.statistics') }}</span>
          </div>
        </template>
        <StatisticPolicies />
      </NTabPane>
    </NTabs>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/retention/index.scss"></style>
