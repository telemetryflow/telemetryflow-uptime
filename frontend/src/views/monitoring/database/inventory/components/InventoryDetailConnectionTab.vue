<script setup lang="ts">
/**
 * InventoryDetailConnectionTab — Connection configuration tab.
 * Edit/Save/Cancel toolbar wrapping ConnectionConfigForm and the
 * TestConnectionResultCard (when a test result is present).
 */
import { useI18n } from 'vue-i18n';
import { TfoIcon, TfoSectionCard, TfoButton } from '@/platform';
import {
  ConnectionConfigForm,
  TestConnectionResultCard,
} from '@/components/db-monitoring';
import type { TestResult } from '@/components/db-monitoring';
import type { DatabaseInstanceDetail } from '@/types/db-monitoring-inventory';

defineProps<{
  instance: DatabaseInstanceDetail;
  connectionForm: Record<string, unknown>;
  editing: boolean;
  saving: boolean;
  testResult: TestResult | null;
}>();

defineEmits<{
  (e: 'update:connectionForm', value: Record<string, unknown>): void;
  (e: 'edit'): void;
  (e: 'cancel'): void;
  (e: 'save'): void;
}>();

const { t } = useI18n();
</script>

<template>
  <TfoSectionCard
    :title="t('monitoring.database.inventory.connectionConfiguration')"
    icon="carbon:connect"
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
        <ConnectionConfigForm
          :model-value="connectionForm"
          :db-type="instance.type"
          :disabled="!editing"
          :editing="editing"
          @update:model-value="$emit('update:connectionForm', $event)"
        />
      </div>
      <div v-if="testResult">
        <TestConnectionResultCard :result="testResult" />
      </div>
    </div>
  </TfoSectionCard>
</template>
