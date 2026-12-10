<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { NCard, NSpace, NTag } from 'naive-ui';
import { TfoIcon } from '@/platform'

const { t } = useI18n();
import type { ReplicationStatus } from '@/types/db-monitoring-postgresql';

const props = defineProps<{
  replication: ReplicationStatus;
}>();

function lagSeverity(replayLagSec: number): 'success' | 'warning' | 'error' {
  if (replayLagSec < 1) return 'success';
  if (replayLagSec < 5) return 'warning';
  return 'error';
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}
</script>

<template>
  <div class="replication-topology">
    <!-- Primary node -->
    <TfoCard
      size="small"
      :class="['topology-node', 'topology-primary']"
    >
      <NSpace
        align="center"
        justify="space-between"
      >
        <NSpace align="center">
          <TfoIcon
            icon="carbon:data-base"
            width="20"
            class="text-blue-500"
          />
          <span class="font-semibold">{{ replication.isPrimary ? t('monitoring.database.postgresql.replication.primary') : t('monitoring.database.postgresql.replication.standby') }}</span>
        </NSpace>
        <NTag
          type="success"
          size="small"
        >
          {{ t('monitoring.database.postgresql.replication.primary') }}
        </NTag>
      </NSpace>
    </TfoCard>

    <!-- Standby nodes -->
    <div
      v-if="replication.standbys.length > 0"
      class="topology-standbys"
    >
      <div class="topology-connector" />
      <div class="standby-grid">
        <TfoCard
          v-for="standby in replication.standbys"
          :key="standby.applicationName"
          size="small"
          class="topology-node"
        >
          <NSpace vertical>
            <NSpace
              align="center"
              justify="space-between"
            >
              <NSpace align="center">
                <TfoIcon
                  icon="carbon:data-base"
                  width="16"
                  class="text-gray-400"
                />
                <span class="font-medium text-sm">{{ standby.applicationName }}</span>
              </NSpace>
              <NTag
                :type="standby.state === 'streaming' ? 'success' : 'warning'"
                size="small"
              >
                {{ standby.state }}
              </NTag>
            </NSpace>
            <div class="text-xs text-gray-400">
              {{ standby.clientAddr }}
            </div>
            <NSpace size="small">
              <NTag
                :type="lagSeverity(standby.replayLagSec)"
                size="small"
              >
                {{ t('monitoring.database.postgresql.replication.lag') }}: {{ standby.replayLagSec.toFixed(3) }}s
              </NTag>
              <NTag size="small">
                {{ formatBytes(standby.lagBytes) }}
              </NTag>
            </NSpace>
          </NSpace>
        </TfoCard>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/monitoring/database/postgresql/components/ReplicationTopology.scss"></style>
