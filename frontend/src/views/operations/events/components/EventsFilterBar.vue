<script setup lang="ts">
// EventsFilterBar — search / event-type / severity filters for the alert
// activity feed. Uses the global TfoFilterSection + .filter-row layout.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { NInput } from "naive-ui";
import { TfoFilterSection, TfoIcon, TfoSelect, TfoBadge, TfoButton } from "@/platform";
import type { AlertSeverity } from "@/types";
import type { EventType } from "../useEventsData";

defineProps<{ filteredCount: number; totalCount: number }>();

const search = defineModel<string>("search", { default: "" });
const type = defineModel<EventType[]>("type", { default: () => [] });
const severity = defineModel<AlertSeverity[]>("severity", { default: () => [] });

const emit = defineEmits<{ apply: []; refresh: [] }>();

const { t } = useI18n();

const typeOptions = computed(() => [
  { label: t("operations.events.type.triggered"), value: "triggered" },
  { label: t("operations.events.type.acknowledged"), value: "acknowledged" },
  { label: t("operations.events.type.silenced"), value: "silenced" },
  { label: t("operations.events.type.resolved"), value: "resolved" },
]);
const severityOptions = computed(() => [
  { label: t("operations.events.severity.critical"), value: "critical" },
  { label: t("operations.events.severity.warning"), value: "warning" },
  { label: t("operations.events.severity.info"), value: "info" },
]);
</script>

<template>
  <TfoFilterSection
    :title="t('operations.events.filter.title')"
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
          {{ t('operations.events.filter.search') }}
        </label>
        <NInput
          v-model:value="search"
          :placeholder="t('operations.events.filter.searchPlaceholder')"
          clearable
          size="small"
          class="filter-select"
        >
          <template #prefix><TfoIcon icon="carbon:search" :size="14" /></template>
        </NInput>
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:list" />
          {{ t('operations.events.filter.type') }}
        </label>
        <TfoSelect
          v-model:value="type"
          :options="typeOptions"
          multiple
          clearable
          size="small"
          class="filter-select"
          :placeholder="t('operations.events.filter.allTypes')"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label">
          <TfoIcon icon="carbon:warning-alt" />
          {{ t('operations.events.filter.severity') }}
        </label>
        <TfoSelect
          v-model:value="severity"
          :options="severityOptions"
          multiple
          clearable
          size="small"
          class="filter-select"
          :placeholder="t('operations.events.filter.allSeverities')"
        />
      </div>
    </div>
  </TfoFilterSection>
</template>
