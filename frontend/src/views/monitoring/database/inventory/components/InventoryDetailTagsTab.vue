<script setup lang="ts">
/**
 * InventoryDetailTagsTab — Instance tags editor tab.
 */
import { useI18n } from 'vue-i18n';
import { TfoSectionCard } from '@/platform';
import { TagEditor } from '@/components/db-monitoring';

defineProps<{
  tags: Array<{ key: string; value: string }>;
}>();

defineEmits<{
  (e: 'update:tags', value: Array<{ key: string; value: string }>): void;
}>();

const { t } = useI18n();
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.database.inventory.instanceTags')"
    icon="carbon:tag"
  >
    <TagEditor
      :model-value="tags"
      @update:model-value="$emit('update:tags', $event)"
    />
  </TfoSectionCard>
</template>
