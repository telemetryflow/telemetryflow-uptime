<script setup lang="ts">
/**
 * OverviewTab — "Overview" tab of the ClickHouse instance detail page.
 * Renders the instance metadata descriptions (host / ports / cluster /
 * version / status / timestamps) followed by the Throughput and Memory
 * chart sections.
 */
import { useI18n } from 'vue-i18n';
import { NDescriptions, NDescriptionsItem } from 'naive-ui';
import { formatDateTime } from '@/utils/format';
import type { ClickHouseInstance } from '@/types/db-monitoring-clickhouse';
import ThroughputSection from './ThroughputSection.vue';
import MemorySection from './MemorySection.vue';

defineProps<{
  instance: ClickHouseInstance;
  instanceId: string;
}>();

const { t } = useI18n();
</script>

<template>
  <section class="space-y-4">
    <NDescriptions
      label-placement="left"
      :column="2"
    >
      <NDescriptionsItem :label="t('monitoring.database.shared.host')">
        {{ instance.host }}:{{ instance.httpPort }}
      </NDescriptionsItem>
      <NDescriptionsItem :label="t('monitoring.database.clickhouse.form.nativePort')">
        {{ instance.nativePort }}
      </NDescriptionsItem>
      <NDescriptionsItem :label="t('monitoring.database.clickhouse.instances.columns.cluster')">
        {{ instance.clusterName ?? '-' }}
      </NDescriptionsItem>
      <NDescriptionsItem :label="t('monitoring.database.clickhouse.instances.columns.version')">
        {{ instance.version ?? '-' }}
      </NDescriptionsItem>
      <NDescriptionsItem :label="t('monitoring.database.clickhouse.instances.columns.status')">
        {{ instance.status }}
      </NDescriptionsItem>
      <NDescriptionsItem :label="t('monitoring.database.clickhouse.instances.columns.lastSeen')">
        {{ instance.lastSeenAt ? formatDateTime(instance.lastSeenAt) : '-' }}
      </NDescriptionsItem>
      <NDescriptionsItem :label="t('monitoring.database.clickhouse.detail.created')">
        {{ formatDateTime(instance.createdAt) }}
      </NDescriptionsItem>
      <NDescriptionsItem :label="t('monitoring.database.clickhouse.detail.updated')">
        {{ formatDateTime(instance.updatedAt) }}
      </NDescriptionsItem>
    </NDescriptions>

    <div class="space-y-4">
      <ThroughputSection :instance-id="instanceId" />
      <MemorySection :instance-id="instanceId" />
    </div>
  </section>
</template>
