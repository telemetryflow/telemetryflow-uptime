<script setup lang="ts">
/**
 * InventoryDetailOverviewTab — Overview tab content for the Database
 * Inventory Detail page. Three grouped key/value info sections rendered with
 * the TFO standard TfoKeyValueColor (colorful icon + label, own header +
 * count badge): Identity & Connection, Status & Health, Timestamps.
 *
 * Status and error-count values keep their tinted colored badge via
 * `#value-*` slots so the semantic coloring is preserved.
 */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { NTag } from 'naive-ui';
import { TfoKeyValueColor } from '@/platform';
import type { ColorKeyValueRow } from '@/platform';
import { formatDateTime } from '@/utils/format';
import type { DatabaseInstanceDetail } from '@/types/db-monitoring-inventory';

const props = defineProps<{
  instance: DatabaseInstanceDetail;
}>();

const { t } = useI18n();

const DASH = '—';

/** Status → accent color used for the status badge tint. */
const STATUS_COLORS: Record<string, string> = {
  online: '#18a058',
  offline: '#d03050',
  degraded: '#f0a020',
  maintenance: '#2080f0',
  unknown: '#8b8b8b',
};

/** Capitalize the first letter for human-friendly display of raw enum values. */
const titleCase = (s: string): string =>
  s ? s.charAt(0).toUpperCase() + s.slice(1) : s;

const statusColor = computed(
  () => STATUS_COLORS[props.instance.status] ?? STATUS_COLORS.unknown,
);
const statusLabel = computed(() => titleCase(props.instance.status));
const errorCount = computed(() => props.instance.errorCount ?? 0);
const errorColor = computed(() =>
  errorCount.value > 0 ? STATUS_COLORS.offline : STATUS_COLORS.online,
);

/** Build a tinted-pill color binding for NTag from a semantic color. */
function pill(color: string) {
  return {
    color: `color-mix(in srgb, ${color} 14%, transparent)`,
    textColor: color,
  };
}

const connectionRows = computed<ColorKeyValueRow[]>(() => {
  const i = props.instance;
  return [
    { key: t('monitoring.database.inventory.instanceName'), value: i.displayName || i.name, icon: 'carbon:data-base', iconColor: '#6366f1' },
    { key: t('monitoring.database.shared.type'), value: i.type, icon: 'carbon:sql', iconColor: '#8b5cf6' },
    { key: t('monitoring.database.shared.host'), value: i.host, icon: 'carbon:network-3', iconColor: '#0ea5e9', mono: true },
    { key: t('monitoring.database.shared.port'), value: i.port, icon: 'carbon:port-input', iconColor: '#0ea5e9', mono: true },
    { key: t('monitoring.database.shared.database'), value: i.databaseName ?? DASH, icon: 'carbon:datastore', iconColor: '#14b8a6', mono: true },
    { key: t('monitoring.database.shared.provider'), value: i.provider, icon: 'carbon:cloud', iconColor: '#f59e0b' },
    { key: t('monitoring.database.shared.region'), value: i.region ?? DASH, icon: 'carbon:location', iconColor: '#ec4899' },
    { key: t('monitoring.database.inventory.agentId'), value: i.agentId ?? DASH, icon: 'carbon:bot', iconColor: '#64748b', mono: true },
  ];
});

const healthRows = computed<ColorKeyValueRow[]>(() => {
  const i = props.instance;
  const rows: ColorKeyValueRow[] = [
    { key: t('monitoring.database.shared.status'), icon: 'carbon:pulse', iconColor: statusColor.value, slot: 'status' },
    { key: t('monitoring.database.inventory.environment'), value: i.environment ? titleCase(i.environment) : DASH, icon: 'carbon:cloud', iconColor: '#f59e0b' },
    { key: t('monitoring.database.shared.version'), value: i.version ?? DASH, icon: 'carbon:version', iconColor: '#8b5cf6', mono: true },
    {
      key: t('monitoring.database.inventory.colTags'),
      value:
        i.tags && i.tags.length
          ? i.tags.map((tag) => `${tag.key}=${tag.value}`).join(', ')
          : DASH,
      icon: 'carbon:tag',
      iconColor: '#0ea5e9',
    },
    { key: t('monitoring.database.inventory.errorCount'), icon: 'carbon:warning-alt', iconColor: errorColor.value, slot: 'errors' },
  ];
  if (i.lastError) {
    rows.push({
      key: t('monitoring.database.inventory.lastError'),
      value: i.lastError,
      icon: 'carbon:warning-alt-filled',
      iconColor: '#d03050',
      valueColor: '#d03050',
    });
  }
  return rows;
});

const timestampRows = computed<ColorKeyValueRow[]>(() => {
  const i = props.instance;
  return [
    { key: t('monitoring.database.shared.lastSeen'), value: i.lastSeenAt ? formatDateTime(i.lastSeenAt) : DASH, icon: 'carbon:time', iconColor: '#f59e0b', mono: true },
    { key: t('monitoring.database.shared.created'), value: formatDateTime(i.createdAt), icon: 'carbon:add-alt', iconColor: '#14b8a6', mono: true },
    { key: t('monitoring.database.shared.updated'), value: formatDateTime(i.updatedAt), icon: 'carbon:renew', iconColor: '#6366f1', mono: true },
  ];
});
</script>

<template>
  <div class="grid grid--2">
    <TfoKeyValueColor
      :title="t('monitoring.database.inventory.stepConnection')"
      icon="carbon:network-3"
      :rows="connectionRows"
    />

    <TfoKeyValueColor
      :title="t('monitoring.database.inventory.healthActivity')"
      icon="carbon:activity"
      :rows="healthRows"
    >
      <template #value-status>
        <NTag
          size="small"
          :bordered="false"
          :color="pill(statusColor)"
        >
          {{ statusLabel }}
        </NTag>
      </template>
      <template #value-errors>
        <NTag
          size="small"
          :bordered="false"
          :color="pill(errorColor)"
        >
          {{ errorCount }}
        </NTag>
      </template>
    </TfoKeyValueColor>

    <TfoKeyValueColor
      :title="t('monitoring.database.inventory.timestamps')"
      icon="carbon:time"
      :rows="timestampRows"
    />
  </div>
</template>
