<script setup lang="ts">
// RuleTemplatesFilterBar — category / severity / source / search filters for the
// Alert Rule Templates page. Mirrors RulesFilterBar house style.
import { useI18n } from "vue-i18n";
import { NInput } from "naive-ui";
import type { SelectOption } from "naive-ui";
import { TfoFilterSection, TfoIcon, TfoSelect, TfoBadge, TfoButton } from "@/platform";

defineProps<{
  categoryOptions: SelectOption[];
  severityOptions: SelectOption[];
  sourceOptions: SelectOption[];
  filteredCount: number;
  totalCount: number;
}>();

const search = defineModel<string>("search", { default: "" });
const category = defineModel<string[]>("category", { default: () => [] });
const severity = defineModel<string[]>("severity", { default: () => [] });
const source = defineModel<string[]>("source", { default: () => [] });

const emit = defineEmits<{ apply: []; refresh: [] }>();

const { t } = useI18n();
</script>

<template>
  <TfoFilterSection :title="t('alerts.ruleTemplates.filter.title')" icon="filter">
    <template #actions>
      <TfoBadge :variant="filteredCount > 0 ? 'success' : 'error'">
        <span class="badge-number">{{ filteredCount }}</span>
        / {{ totalCount }}
      </TfoBadge>
      <div class="filter-buttons">
        <TfoButton variant="primary" size="sm" @click="emit('apply')">
          <template #icon-left><TfoIcon icon="carbon:checkmark" /></template>
          {{ t('common.apply') }}
        </TfoButton>
        <TfoButton variant="ghost" size="sm" @click="emit('refresh')">
          <template #icon-left><TfoIcon icon="carbon:renew" /></template>
          {{ t('common.refresh') }}
        </TfoButton>
      </div>
    </template>
    <div class="filter-row">
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:search" />
          {{ t('alerts.ruleTemplates.filter.search') }}
        </label>
        <NInput
          v-model:value="search"
          :placeholder="t('alerts.ruleTemplates.filter.searchPlaceholder')"
          clearable
          size="small"
          class="filter-select"
        >
          <template #prefix><TfoIcon icon="carbon:search" :size="14" /></template>
        </NInput>
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:categories" />
          {{ t('alerts.ruleTemplates.filter.category') }}
        </label>
        <TfoSelect
          v-model:value="category"
          :options="categoryOptions"
          multiple
          clearable
          size="small"
          class="filter-select"
          filterable
          :placeholder="t('alerts.ruleTemplates.filter.category')"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:warning-alt" />
          {{ t('alerts.ruleTemplates.filter.severity') }}
        </label>
        <TfoSelect
          v-model:value="severity"
          :options="severityOptions"
          multiple
          clearable
          size="small"
          class="filter-select"
          :placeholder="t('alerts.ruleTemplates.filter.severity')"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:data-base" />
          {{ t('alerts.ruleTemplates.filter.source') }}
        </label>
        <TfoSelect
          v-model:value="source"
          :options="sourceOptions"
          multiple
          clearable
          size="small"
          class="filter-select"
          filterable
          :placeholder="t('alerts.ruleTemplates.filter.source')"
        />
      </div>
    </div>
  </TfoFilterSection>
</template>
