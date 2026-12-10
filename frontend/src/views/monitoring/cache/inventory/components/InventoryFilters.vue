<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import { TfoSelect, TfoIcon, TfoBadge } from "@/platform";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoFilterSection from "@/platform/components/filters/TfoFilterSection.vue";
import TfoInput from "@/platform/components/inputs/TfoInput.vue";

const { t } = useI18n();

defineProps<{ filteredCount?: number; totalCount?: number }>();
const emit = defineEmits<{ apply: []; refresh: [] }>();

const search = defineModel<string>("search", { default: "" });
const typeFilter = defineModel<string[]>("typeFilter", { default: () => [] });
const statusFilter = defineModel<string[]>("statusFilter", { default: () => [] });

const typeOptions = computed(() => [
  { label: t("monitoring.cache.engines.redis"), value: "redis" },
  { label: t("monitoring.cache.engines.memcache"), value: "memcache" },
  { label: t("monitoring.cache.engines.valkey"), value: "valkey" },
]);
const statusOptions = computed(() => [
  { label: t("monitoring.cache.status.healthy"), value: "healthy" },
  { label: t("monitoring.cache.status.degraded"), value: "degraded" },
  { label: t("monitoring.cache.status.unreachable"), value: "unreachable" },
]);
</script>

<template>
  <TfoFilterSection :title="t('monitoring.cache.inventory.filtersTitle')" icon="filter" collapsible>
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
        <TfoInput v-model="search" :placeholder="t('monitoring.cache.inventory.searchPlaceholder')" icon="carbon:search" class="filter-select" />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:data-base" /> {{ t('monitoring.cache.inventory.table.engine') }}</label>
        <TfoSelect
          v-model:value="typeFilter"
          :options="typeOptions"
          :placeholder="t('monitoring.cache.inventory.allEngines')"
          multiple clearable size="small" class="filter-select" max-tag-count="responsive"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:status-change" /> {{ t('monitoring.cache.table.status') }}</label>
        <TfoSelect
          v-model:value="statusFilter"
          :options="statusOptions"
          :placeholder="t('monitoring.cache.inventory.allStatuses')"
          multiple clearable size="small" class="filter-select" max-tag-count="responsive"
        />
      </div>
    </div>
  </TfoFilterSection>
</template>
