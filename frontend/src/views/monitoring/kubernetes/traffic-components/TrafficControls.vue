<script setup lang="ts">
// TrafficControls — namespace filter + refresh-interval selector.
// Wrapped in the global TfoFilterSection.
import { useI18n } from "vue-i18n";
import { TfoFilterSection, TfoSelect, TfoIcon, TfoButton } from "@/platform";
import type { SelectOption } from "naive-ui";

const props = defineProps<{
  namespace: string | null;
  refreshMs: number;
  namespaceOptions: SelectOption[];
  loading?: boolean;
}>();

const emit = defineEmits<{
  "update:namespace": [v: string | null];
  "update:refreshMs": [v: number];
  apply: [];
  refresh: [];
}>();

const { t } = useI18n();

const refreshOptions: SelectOption[] = [
  { label: "10s", value: 10_000 },
  { label: "30s", value: 30_000 },
];
</script>

<template>
  <TfoFilterSection
    :title="t('monitoring.kubernetes.traffic.controlsTitle')"
    icon="carbon:settings-adjust"
    collapsible
  >
    <template #actions>
      <div class="filter-buttons">
        <TfoButton variant="primary" size="sm" @click="emit('apply')">
          <template #icon-left><TfoIcon icon="carbon:checkmark" /></template>
          {{ t('common.apply') }}
        </TfoButton>
        <TfoButton
          variant="ghost"
          size="sm"
          :disabled="props.loading"
          @click="emit('refresh')"
        >
          <template #icon-left><TfoIcon icon="carbon:restart" /></template>
          {{ t('common.refresh') }}
        </TfoButton>
      </div>
    </template>

    <div class="filter-row">
    <div class="filter-item">
      <label class="filter-label">
        <TfoIcon icon="carbon:box" />
        {{ t('monitoring.kubernetes.traffic.namespace') }}
      </label>
      <TfoSelect
        :value="props.namespace"
        :options="props.namespaceOptions"
        :placeholder="t('monitoring.kubernetes.traffic.allNamespaces')"
        size="small"
        class="filter-select"
        clearable
        filterable
        @update:value="(v: string | null) => emit('update:namespace', v)"
      />
    </div>

    <div class="filter-item">
      <label class="filter-label">
        <TfoIcon icon="carbon:renew" />
        {{ t('monitoring.kubernetes.traffic.refreshInterval') }}
      </label>
      <TfoSelect
        :value="props.refreshMs"
        :options="refreshOptions"
        size="small"
        class="filter-select"
        @update:value="(v: number) => emit('update:refreshMs', v)"
      />
    </div>
    </div>
  </TfoFilterSection>
</template>
