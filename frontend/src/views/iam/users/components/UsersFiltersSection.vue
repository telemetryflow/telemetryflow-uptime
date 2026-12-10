<script setup lang="ts">
/**
 * IAM Users filter panel — adopts the global `TfoFilterSection` design
 * (mirrors the Agent / Infra monitoring pattern): a titled, collapsible panel
 * with a count badge + Refresh action in the header and the search/select
 * controls laid out in a `filter-row` body.
 *
 * All filter state lives in `useUsersState` (two-way bound via `v-model:*`);
 * the composable's watchers auto-fetch when any filter changes, so the header
 * button just re-runs the current query via `refresh`.
 */
import { useI18n } from "vue-i18n";
import { TfoFilterSection, TfoIcon, TfoBadge } from "@/platform";
import { NButton, NInput, NSelect } from "naive-ui";
import type { SelectOption } from "naive-ui";
import { TfoSelect, TfoTextInput } from "@/platform";

const { t } = useI18n();

defineProps<{
  orgOptions: SelectOption[];
  workspaceOptions: SelectOption[];
  tenantOptions: SelectOption[];
  statusOptions: SelectOption[];
  filteredCount: number;
  totalCount: number;
}>();

const emit = defineEmits<{ apply: []; refresh: [] }>();

const searchQuery = defineModel<string>("searchQuery", { default: "" });
const filterOrgId = defineModel<string | null>("filterOrgId", {
  default: null,
});
const filterWorkspaceId = defineModel<string | null>("filterWorkspaceId", {
  default: null,
});
const filterTenantId = defineModel<string | null>("filterTenantId", {
  default: null,
});
const filterStatus = defineModel<string | null>("filterStatus", {
  default: null,
});
</script>

<template>
  <TfoFilterSection
    :title="t('iam.users.filters.title')"
    icon="filter"
    collapsible
  >
    <template #actions>
      <TfoBadge :variant="filteredCount > 0 ? 'success' : 'error'">
        <span class="badge-number">{{ filteredCount }}</span>
        / {{ totalCount }}
      </TfoBadge>
      <div class="filter-buttons">
        <NButton
          type="primary"
          size="small"
          @click="emit('apply')"
        >
          <template #icon>
            <TfoIcon icon="carbon:checkmark" />
          </template>
          {{ t("common.apply") }}
        </NButton>
        <NButton
          ghost
          size="small"
          class="filter-btn-ghost"
          @click="emit('refresh')"
        >
          <template #icon>
            <TfoIcon icon="carbon:renew" />
          </template>
          {{ t("common.refresh") }}
        </NButton>
      </div>
    </template>

    <div class="filter-row">
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:search" /> {{ t("common.search") }}</label>
        <TfoTextInput
          v-model:value="searchQuery"
          :placeholder="t('iam.users.filters.searchPlaceholder')"
          size="small"
          clearable
          class="filter-select"
        >
          <template #prefix>
            <TfoIcon icon="carbon:search" />
          </template>
        </TfoTextInput>
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:enterprise" /> {{ t("iam.users.fields.organization") }}</label>
        <TfoSelect
          v-model:value="filterOrgId"
          :options="orgOptions"
          :placeholder="t('iam.users.fields.organization')"
          size="small"
          clearable
          class="filter-select"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:folder" /> {{ t("iam.users.fields.workspace") }}</label>
        <TfoSelect
          v-model:value="filterWorkspaceId"
          :options="workspaceOptions"
          :placeholder="t('iam.users.fields.workspace')"
          size="small"
          clearable
          :disabled="!filterOrgId || filterOrgId === 'all'"
          class="filter-select"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:group" /> {{ t("iam.users.fields.tenant") }}</label>
        <TfoSelect
          v-model:value="filterTenantId"
          :options="tenantOptions"
          :placeholder="t('iam.users.fields.tenant')"
          size="small"
          clearable
          :disabled="!filterWorkspaceId || filterWorkspaceId === 'all'"
          class="filter-select"
        />
      </div>
      <div class="filter-item">
        <label class="filter-label"><TfoIcon icon="carbon:status-change" /> {{ t("iam.users.fields.status") }}</label>
        <TfoSelect
          v-model:value="filterStatus"
          :options="statusOptions"
          :placeholder="t('iam.users.fields.status')"
          size="small"
          clearable
          class="filter-select"
        />
      </div>
    </div>
  </TfoFilterSection>
</template>
