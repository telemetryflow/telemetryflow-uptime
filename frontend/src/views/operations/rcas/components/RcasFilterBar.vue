<script setup lang="ts">
// RcasFilterBar — search + analysis-status filters. TfoFilterSection layout.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NInput } from "naive-ui";
import { TfoFilterSection, TfoIcon, TfoSelect, TfoBadge, TfoButton } from "@/platform";

defineProps<{ filteredCount: number; totalCount: number }>();

const search = defineModel<string>("search", { default: "" });
const status = defineModel<Array<"completed" | "failed">>("status", { default: () => [] });

const emit = defineEmits<{ apply: []; refresh: [] }>();

const { t } = useI18n();

const statusOptions = computed(() => [
  { label: t("operations.rcas.status.completed"), value: "completed" },
  { label: t("operations.rcas.status.failed"), value: "failed" },
]);
</script>

<template>
  <TfoFilterSection
    :title="t('operations.rcas.filter.title')"
    icon="filter"
  >
    <template #actions>
      <TfoBadge :variant="filteredCount > 0 ? 'success' : 'error'">
        <span class="badge-number">{{ filteredCount }}</span>
        / {{ totalCount }}
      </TfoBadge>
      <div class="filter-buttons">
        <TfoButton
          variant="primary"
          size="sm"
          @click="emit('apply')"
        >
          <template #icon-left><TfoIcon icon="carbon:checkmark" /></template>
          {{ t('common.apply') }}
        </TfoButton>
        <TfoButton
          variant="ghost"
          size="sm"
          @click="emit('refresh')"
        >
          <template #icon-left><TfoIcon icon="carbon:renew" /></template>
          {{ t('common.refresh') }}
        </TfoButton>
      </div>
    </template>
    <div class="filter-row">
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:search" /> {{ t('common.search') }}</label>
        <NInput
          v-model:value="search"
          :placeholder="t('operations.rcas.filter.searchPlaceholder')"
          size="small"
          clearable
          class="filter-select"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:status-change" /> {{ t('operations.rcas.filter.status') }}</label>
        <TfoSelect
          v-model:value="status"
          :options="statusOptions"
          multiple
          clearable
          size="small"
          class="filter-select"
          :placeholder="t('operations.rcas.filter.allStatuses')"
        />
      </div>
    </div>
  </TfoFilterSection>
</template>
