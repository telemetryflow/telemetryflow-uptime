<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { SelectOption } from "naive-ui";
import { TfoSelect, TfoIcon, TfoBadge } from "@/platform";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoFilterSection from "@/platform/components/filters/TfoFilterSection.vue";
import TfoInput from "@/platform/components/inputs/TfoInput.vue";

const { t } = useI18n();

defineProps<{ filteredCount?: number; totalCount?: number; statusOptions: SelectOption[] }>();
const emit = defineEmits<{ apply: []; refresh: [] }>();

const search = defineModel<string>("search", { default: "" });
const statusFilter = defineModel<string[]>("statusFilter", { default: () => [] });
</script>

<template>
  <TfoFilterSection :title="t('monitoring.cache.overview.filtersTitle')" icon="filter" collapsible>
    <template #actions>
      <TfoBadge :variant="(filteredCount ?? 0) > 0 ? 'success' : 'error'">
        <span class="badge-number">{{ filteredCount ?? 0 }}</span>
        / {{ totalCount ?? 0 }}
      </TfoBadge>
      <div class="filter-buttons">
        <TfoButton variant="primary" size="sm" @click="emit('apply')">
          <template #icon-left><TfoIcon icon="carbon:checkmark" /></template>
          {{ t('common.apply') }}
        </TfoButton>
        <TfoButton variant="ghost" size="sm" @click="emit('refresh')">
          <template #icon-left><TfoIcon icon="carbon:restart" /></template>
          {{ t('common.refresh') }}
        </TfoButton>
      </div>
    </template>

    <div class="filter-row">
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:search" /> {{ t('common.search') }}</label>
        <TfoInput v-model="search" :placeholder="t('monitoring.cache.overview.searchPlaceholder')" icon="carbon:search" class="filter-select" />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:status-change" /> {{ t('monitoring.cache.table.status') }}</label>
        <TfoSelect
          v-model:value="statusFilter"
          :options="statusOptions"
          :placeholder="t('monitoring.cache.overview.allStatuses')"
          multiple clearable size="small" class="filter-select" max-tag-count="responsive"
        />
      </div>
    </div>
  </TfoFilterSection>
</template>
