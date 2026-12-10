<script setup lang="ts">
import { NForm, NSwitch, NDynamicTags } from 'naive-ui';
import { TfoFormItem, TfoInputNumber } from '@/platform';

const props = defineProps<{
  modelValue: Record<string, unknown>;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: Record<string, unknown>];
}>();

function updateField(field: string, value: unknown) {
  emit('update:modelValue', { ...props.modelValue, [field]: value });
}
</script>

<template>
  <NForm
    label-placement="left"
    label-width="200"
  >
    <TfoFormItem label="Collection Interval (seconds)">
      <TfoInputNumber
        :value="(modelValue.collectionIntervalSeconds as number) ?? 30"
        :disabled="disabled"
        :min="5"
        :max="300"
        :step="5"
        @update:value="(v: number | null) => updateField('collectionIntervalSeconds', v ?? 30)"
      />
    </TfoFormItem>
    <TfoFormItem label="Query Analytics">
      <NSwitch
        :value="(modelValue.queryAnalyticsEnabled as boolean) ?? false"
        :disabled="disabled"
        @update:value="(v: boolean) => updateField('queryAnalyticsEnabled', v)"
      />
    </TfoFormItem>
    <TfoFormItem label="Schema Monitoring">
      <NSwitch
        :value="(modelValue.schemaMonitoringEnabled as boolean) ?? false"
        :disabled="disabled"
        @update:value="(v: boolean) => updateField('schemaMonitoringEnabled', v)"
      />
    </TfoFormItem>
    <TfoFormItem label="Include Databases">
      <NDynamicTags
        :value="(modelValue.includeDatabases as string[]) ?? []"
        :disabled="disabled"
        @update:value="(v: string[]) => updateField('includeDatabases', v)"
      />
    </TfoFormItem>
    <TfoFormItem label="Exclude Databases">
      <NDynamicTags
        :value="(modelValue.excludeDatabases as string[]) ?? []"
        :disabled="disabled"
        @update:value="(v: string[]) => updateField('excludeDatabases', v)"
      />
    </TfoFormItem>
  </NForm>
</template>
