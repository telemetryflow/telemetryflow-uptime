<script setup lang="ts">
/**
 * InventoryDetailCollectionTab — Collection configuration tab.
 * Edit/Save/Cancel toolbar wrapping CollectionConfigForm.
 */
import { useI18n } from 'vue-i18n';
import { TfoIcon, TfoSectionCard, TfoButton } from '@/platform';
import { CollectionConfigForm } from '@/components/db-monitoring';

defineProps<{
  collectionForm: Record<string, unknown>;
  editing: boolean;
  saving: boolean;
}>();

defineEmits<{
  (e: 'update:collectionForm', value: Record<string, unknown>): void;
  (e: 'edit'): void;
  (e: 'cancel'): void;
  (e: 'save'): void;
}>();

const { t } = useI18n();
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.database.inventory.collectionConfiguration')"
    icon="carbon:settings-adjust"
  >
    <template #actions>
      <TfoButton
        v-if="!editing"
        variant="secondary"
        @click="$emit('edit')"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:edit" />
        </template>
        {{ t('monitoring.database.shared.edit') }}
      </TfoButton>
      <template v-else>
        <TfoButton
          variant="primary"
          :disabled="saving"
          @click="$emit('save')"
        >
          {{ t('monitoring.database.shared.save') }}
        </TfoButton>
        <TfoButton
          variant="ghost"
          @click="$emit('cancel')"
        >
          {{ t('common.cancel') }}
        </TfoButton>
      </template>
    </template>
    <div>
      <div style="max-width: 600px">
        <CollectionConfigForm
          :model-value="collectionForm"
          :disabled="!editing"
          @update:model-value="$emit('update:collectionForm', $event)"
        />
      </div>
    </div>
  </TfoSectionCard>
</template>
