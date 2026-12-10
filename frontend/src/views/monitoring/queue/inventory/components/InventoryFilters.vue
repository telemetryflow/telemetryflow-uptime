<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { type SelectOption } from "naive-ui";
import { TfoSelect, TfoIcon, TfoBadge, TfoButton } from "@/platform";
import TfoFilterSection from "@/platform/components/filters/TfoFilterSection.vue";
import TfoInput from "@/platform/components/inputs/TfoInput.vue";

const { t } = useI18n();

defineProps<{
  filteredCount?: number;
  totalCount?: number;
  typeOptions: SelectOption[];
  statusOptions: SelectOption[];
}>();
const emit = defineEmits<{ apply: []; refresh: [] }>();

const search = defineModel<string>("search", { default: "" });
const typeFilter = defineModel<string[]>("typeFilter", { default: () => [] });
const statusFilter = defineModel<string[]>("statusFilter", { default: () => [] });
</script>

<template>
  <TfoFilterSection :title="t('monitoring.queue.inventory.filtersTitle')" icon="filter" collapsible>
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
        <TfoButton variant="ghost" size="sm" class="filter-btn-ghost" @click="emit('refresh')">
          <template #icon-left><TfoIcon icon="carbon:restart" /></template>
          {{ t('common.refresh') }}
        </TfoButton>
      </div>
    </template>

    <div class="filter-row">
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:search" /> {{ t('common.search') }}</label>
        <TfoInput v-model="search" :placeholder="t('monitoring.queue.inventory.searchPlaceholder')" icon="carbon:search" class="filter-select" />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:data-base" /> {{ t('monitoring.queue.inventory.colEngine') }}</label>
        <TfoSelect
          v-model:value="typeFilter"
          :options="typeOptions"
          :placeholder="t('monitoring.queue.inventory.allEngines')"
          multiple clearable size="small" class="filter-select" max-tag-count="responsive"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:status-change" /> {{ t('monitoring.queue.shared.statusCaption') }}</label>
        <TfoSelect
          v-model:value="statusFilter"
          :options="statusOptions"
          :placeholder="t('monitoring.queue.inventory.allStatuses')"
          multiple clearable size="small" class="filter-select" max-tag-count="responsive"
        />
      </div>
    </div>
  </TfoFilterSection>
</template>
