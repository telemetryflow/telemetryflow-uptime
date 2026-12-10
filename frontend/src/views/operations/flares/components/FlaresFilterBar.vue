<script setup lang="ts">
// FlaresFilterBar — search / status / incident-link filters for the flares
// list. Uses the global TfoFilterSection + .filter-row layout.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NInput } from "naive-ui";
import { TfoFilterSection, TfoIcon, TfoSelect, TfoBadge, TfoButton } from "@/platform";
import type { FlareStatus } from "@/api/flares";
import type { FlareLinkFilter } from "../useFlaresData";

defineProps<{ filteredCount: number; totalCount: number }>();

const search = defineModel<string>("search", { default: "" });
const status = defineModel<FlareStatus[]>("status", { default: () => [] });
const link = defineModel<FlareLinkFilter>("link", { default: "all" });

const emit = defineEmits<{ apply: []; refresh: [] }>();

const { t } = useI18n();

const statusOptions = computed(() => [
  { label: t("operations.flares.status.received"), value: "received" },
  { label: t("operations.flares.status.scanned"), value: "scanned" },
  { label: t("operations.flares.status.quarantined"), value: "quarantined" },
]);
const linkOptions = computed(() => [
  { label: t("operations.flares.filter.allLinks"), value: "all" },
  { label: t("operations.flares.filter.linked"), value: "linked" },
  { label: t("operations.flares.filter.unlinked"), value: "unlinked" },
]);
</script>

<template>
  <TfoFilterSection
    :title="t('operations.flares.filter.title')"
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
        <label class="filter-label">
          <TfoIcon icon="carbon:search" />
          {{ t('operations.flares.filter.search') }}
        </label>
        <NInput
          v-model:value="search"
          :placeholder="t('operations.flares.filter.searchPlaceholder')"
          clearable
          size="small"
          class="filter-select"
        >
          <template #prefix><TfoIcon icon="carbon:search" :size="14" /></template>
        </NInput>
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:status-change" />
          {{ t('operations.flares.filter.status') }}
        </label>
        <TfoSelect
          v-model:value="status"
          :options="statusOptions"
          multiple
          clearable
          size="small"
          class="filter-select"
          :placeholder="t('operations.flares.filter.allStatuses')"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:link" />
          {{ t('operations.flares.filter.link') }}
        </label>
        <TfoSelect
          v-model:value="link"
          :options="linkOptions"
          size="small"
          class="filter-select"
          :placeholder="t('operations.flares.filter.allLinks')"
        />
      </div>
    </div>
  </TfoFilterSection>
</template>
