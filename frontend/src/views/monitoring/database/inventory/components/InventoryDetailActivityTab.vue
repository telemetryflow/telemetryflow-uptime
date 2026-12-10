<script setup lang="ts">
/**
 * InventoryDetailActivityTab — Activity log tab. Placeholder state until
 * ClickHouse connectivity is wired.
 */
import { useI18n } from 'vue-i18n';
import { TfoIcon, TfoSectionCard } from '@/platform';

const { t } = useI18n();
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.database.inventory.activityLog')"
    icon="carbon:list"
  >
    <div class="empty-inline">
      <TfoIcon
        icon="carbon:information"
        width="32"
      />
      <span>{{ t('monitoring.database.inventory.activityLogRequires') }}</span>
    </div>
  </TfoSectionCard>
</template>
