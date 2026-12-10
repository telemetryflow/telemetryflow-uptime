<script setup lang="ts">
/**
 * InventoryDetailHeader — page header for the Database Inventory Detail
 * page. Renders the back button, instance title, status/type/provider
 * badges, Test + Delete actions, and the quick-stats card row.
 */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { TfoIcon, TfoStatCard, TfoSectionCard, TfoButton, TfoBadge } from '@/platform';
import { InstanceStatusBadge } from '@/components/db-monitoring';
import { formatDateTime } from '@/utils/format';
import type { DatabaseInstanceDetail } from '@/types/db-monitoring-inventory';

const props = defineProps<{
  instance: DatabaseInstanceDetail;
  testing: boolean;
}>();

defineEmits<{
  (e: 'back'): void;
  (e: 'test'): void;
  (e: 'delete'): void;
}>();

const { t } = useI18n();

const stats = computed(() => {
  const i = props.instance;
  return [
    {
      label: t('monitoring.database.inventory.hostColonPort'),
      value: `${i.host}:${i.port}`,
      icon: 'carbon:network-3',
      accent: 'primary' as const,
    },
    {
      label: t('monitoring.database.shared.database'),
      value: i.databaseName || i.databaseName || '—',
      icon: 'carbon:data-base',
      accent: 'info' as const,
    },
    {
      label: t('monitoring.database.shared.version'),
      value: i.version || '—',
      icon: 'carbon:version',
      accent: 'default' as const,
    },
    {
      label: t('monitoring.database.inventory.environment'),
      value: i.environment || '—',
      icon: 'carbon:cloud',
      accent: 'default' as const,
    },
    {
      label: t('monitoring.database.shared.lastSeen'),
      value: i.lastSeenAt ? formatDateTime(i.lastSeenAt) : '—',
      icon: 'carbon:time',
      accent: 'success' as const,
    },
    {
      label: t('monitoring.database.inventory.errors'),
      value: i.errorCount,
      icon: 'carbon:warning-alt',
      accent: i.errorCount > 0 ? ('error' as const) : ('success' as const),
    },
    {
      label: t('monitoring.database.shared.region'),
      value: i.region || '—',
      icon: 'carbon:location',
      accent: 'default' as const,
    },
    {
      label: t('monitoring.database.inventory.agent'),
      value: i.agentId ? i.agentId.substring(0, 8) + '...' : '—',
      icon: 'carbon:bot',
      accent: 'default' as const,
    },
  ];
});
</script>

<template>
  <TfoSectionCard
    :title="instance.displayName || instance.name"
    icon="carbon:data-base"
  >
    <template #title-extra>
      <TfoButton
        variant="ghost"
        size="sm"
        icon-only
        :aria-label="t('common.back')"
        :title="t('common.back')"
        @click="$emit('back')"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:arrow-left" />
        </template>
      </TfoButton>
    </template>
    <template #actions>
      <InstanceStatusBadge :status="instance.status" />
      <TfoBadge variant="info">
        {{ instance.type }}
      </TfoBadge>
      <TfoBadge variant="default">
        {{ instance.provider }}
      </TfoBadge>
      <TfoButton
        variant="secondary"
        :disabled="testing"
        @click="$emit('test')"
      >
        <template #icon-left>
          <TfoIcon :icon="testing ? 'carbon:circle-dash' : 'carbon:connect'" />
        </template>
        {{ t('monitoring.database.shared.test') }}
      </TfoButton>
      <TfoButton
        variant="danger"
        @click="$emit('delete')"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:trash-can" />
        </template>
        {{ t('monitoring.database.shared.delete') }}
      </TfoButton>
    </template>
    <div>
      <div class="stats-panel-grid">
        <TfoStatCard
          v-for="s in stats"
          :key="s.label"
          :label="s.label"
          :value="s.value"
          :icon="s.icon"
          :accent="s.accent"
        />
      </div>
    </div>
  </TfoSectionCard>
</template>
