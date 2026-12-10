<script setup lang="ts">
import { computed, h, onMounted } from "vue";
import { useI18n } from "vue-i18n";
import {
  NButton,
  NTag,
  NText,
  NDropdown,
} from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import {
  TfoSelect,
  TfoBadge,
  TfoCard,
  TfoFilterSection,
  TfoTextInput,
  createActionColumn,
  timeCell,
} from "@/platform";
import TfoDataTable from "@/platform/components/tables/TfoDataTable.vue";
import TfoSectionCard from "@/platform/components/cards/TfoSectionCard.vue";
import { formatDateTime } from "@/utils/format";
import { ApiKeyNodeGraph } from "./";
import type { ApiKey } from "@/types/apikey";
import {
  API_KEY_TYPES,
  API_KEY_STATUS,
  getApiKeyStatus,
  formatApiKeyDisplay,
} from "@/types/apikey";
import { useApiKeysState } from "../useApiKeysState";

const { t } = useI18n();

const {
  apiKeys,
  organizations,
  workspaces,
  tenants,
  regions,
  loading,
  total,
  page,
  pageSize,
  viewMode,
  searchQuery,
  filterActive,
  filterKeyType,
  activeOptions,
  keyTypeOptions,
  handlePageChange,
  handlePageSizeChange,
  handleSearch,
  handleResetFilters,
  fetchApiKeys,
  openDetailPanel,
  openEditModal,
  handleRotate,
  handleActivate,
  handleDeactivate,
  confirmRevoke,
  confirmDelete,
  getOrgName,
  getOrgColor,
  getStatusTagType,
} = useApiKeysState();

// Defensive fetch: ensure the table always has data on mount, even when the
// shared singleton state hasn't been populated yet by the parent route view.
onMounted(() => {
  if (apiKeys.value.length === 0 && !loading.value) {
    fetchApiKeys();
  }
});

// Filtered API keys for grid view
const filteredApiKeys = computed(() => {
  if (!searchQuery.value) return apiKeys.value;
  const query = searchQuery.value.toLowerCase();
  return apiKeys.value.filter(
    (k) =>
      k.name.toLowerCase().includes(query) ||
      k.description?.toLowerCase().includes(query),
  );
});

const columns = computed<DataTableColumns<ApiKey>>(() => [
  {
    title: t("settings.apiKeys.table.name"),
    subtitle: t("settings.apiKeys.table.nameSub"),
    key: "name",
    width: 350,
    sorter: (a, b) => a.name.localeCompare(b.name),
    render(row) {
      return h("div", { class: "key-name-cell" }, [
        h(
          NText,
          {
            strong: true,
            style: "font-size: 14px; font-weight: 600; display: block",
          },
          { default: () => row.name },
        ),
        row.description
          ? h(
              NText,
              {
                depth: 3,
                style:
                  "font-size: 12px; display: block; margin-top: 2px; white-space: normal; word-break: break-word; overflow-wrap: anywhere; line-height: 1.4;",
              },
              { default: () => row.description },
            )
          : null,
      ]);
    },
  },
  {
    title: t("settings.apiKeys.table.key"),
    subtitle: t("settings.apiKeys.table.keySub"),
    key: "keyHint",
    width: 120,
    align: "center",
    render(row) {
      return h(
        NText,
        { code: true, style: "font-size: 12px" },
        { default: () => formatApiKeyDisplay(row) },
      );
    },
  },
  {
    title: t("settings.apiKeys.table.type"),
    subtitle: t("settings.apiKeys.table.typeSub"),
    key: "keyType",
    width: 100,
    align: "center",
    sorter: (a, b) => a.keyType.localeCompare(b.keyType),
    render(row) {
      return h(
        NTag,
        {
          type: row.keyType === "service" ? "warning" : "info",
          size: "small",
        },
        { default: () => API_KEY_TYPES[row.keyType]?.label },
      );
    },
  },
  {
    title: t("settings.apiKeys.table.status"),
    subtitle: t("settings.apiKeys.table.statusSub"),
    key: "status",
    width: 120,
    align: "center",
    sorter: (a, b) => getApiKeyStatus(a).localeCompare(getApiKeyStatus(b)),
    render(row) {
      const status = getApiKeyStatus(row);
      return h(
        TfoBadge,
        {
          variant: getStatusTagType(status),
        },
        { default: () => API_KEY_STATUS[status]?.label },
      );
    },
  },
  {
    title: t("settings.apiKeys.table.organization"),
    subtitle: t("settings.apiKeys.table.organizationSub"),
    key: "organizationId",
    width: 150,
    align: "center",
    render(row) {
      const orgName = getOrgName(row.organizationId);
      const color = getOrgColor(row.organizationId);
      return h(
        NTag,
        {
          size: "small",
          bordered: false,
          style: `background: ${color.bg}; color: ${color.color}; border: 1px solid ${color.border}; font-weight: 600;`,
        },
        { default: () => orgName },
      );
    },
  },
  {
    title: t("settings.apiKeys.table.rateLimit"),
    subtitle: t("settings.apiKeys.table.rateLimitSub"),
    key: "rateLimit",
    align: "center",
    width: 100,
    sorter: (a, b) => a.rateLimit - b.rateLimit,
    render(row) {
      return h(NText, null, {
        default: () => (row.rateLimit ? `${row.rateLimit}/min` : "—"),
      });
    },
  },
  {
    title: t("settings.apiKeys.table.usage"),
    subtitle: t("settings.apiKeys.table.usageSub"),
    key: "usageCount",
    width: 100,
    align: "center",
    sorter: (a, b) => a.usageCount - b.usageCount,
    render(row) {
      return h(NText, null, { default: () => row.usageCount.toLocaleString() });
    },
  },
  {
    title: t("settings.apiKeys.table.lastUsed"),
    subtitle: t("settings.apiKeys.table.lastUsedSub"),
    key: "lastUsedAt",
    width: 170,
    align: "center",
    sorter: (a, b) => (a.lastUsedAt || 0) - (b.lastUsedAt || 0),
    render(row) {
      if (!row.lastUsedAt)
        return h(NText, { depth: 3 }, { default: () => t("settings.apiKeys.table.never") });
      return timeCell(row.lastUsedAt);
    },
  },
  {
    title: t("settings.apiKeys.table.created"),
    subtitle: t("settings.apiKeys.table.createdSub"),
    key: "createdAt",
    width: 170,
    sorter: (a, b) => a.createdAt - b.createdAt,
    render(row) {
      return timeCell(row.createdAt);
    },
  },
  // Standard right-pinned action column. With >2 actions the builder
  // auto-renders the ⋮ overflow dropdown and inserts a dashed divider
  // before the first danger (destructive) action.
  createActionColumn<ApiKey>(
    [
      { key: "detail", icon: "magnify", label: t("settings.apiKeys.actions.detail") },
      { key: "edit", icon: "edit", label: t("settings.apiKeys.actions.edit") },
      { key: "rotate", icon: "renew", label: t("settings.apiKeys.actions.rotateKey") },
      { key: "toggleActive", icon: "power", label: t("settings.apiKeys.actions.activate") },
      { key: "revoke", icon: "warning-alt", label: t("settings.apiKeys.actions.revoke"), danger: true },
      { key: "delete", icon: "trash-can", label: t("settings.apiKeys.actions.delete"), danger: true },
    ],
    (key, row) => {
      if (key === "toggleActive") {
        // Resolve activate vs deactivate per-row at click time.
        if (row.isActive) handleDeactivate(row);
        else handleActivate(row);
        return;
      }
      handleActionSelect(key, row);
    },
    { title: t("settings.apiKeys.table.actions") },
  ),
]);

// Action dropdown options for grid view
function getActionOptions(row: ApiKey) {
  const status = getApiKeyStatus(row);
  const isRevoked = status === "revoked";

  return [
    { label: t("settings.apiKeys.actions.detail"), key: "detail", icon: "carbon:magnify" },
    { label: t("settings.apiKeys.actions.edit"), key: "edit", disabled: isRevoked, icon: "carbon:edit" },
    {
      label: t("settings.apiKeys.actions.rotateKey"),
      key: "rotate",
      disabled: isRevoked,
      icon: "carbon:renew",
    },
    {
      label: row.isActive
        ? t("settings.apiKeys.actions.deactivate")
        : t("settings.apiKeys.actions.activate"),
      key: row.isActive ? "deactivate" : "activate",
      disabled: isRevoked,
      icon: row.isActive ? "carbon:pause" : "carbon:play",
    },
    { type: "divider" as const, key: "d1" },
    {
      label: t("settings.apiKeys.actions.revoke"),
      key: "revoke",
      disabled: isRevoked,
      icon: "carbon:warning-alt",
    },
    {
      label: t("settings.apiKeys.actions.delete"),
      key: "delete",
      disabled: !isRevoked,
      icon: "carbon:trash-can",
    },
  ];
}

function handleActionSelect(key: string, row: ApiKey) {
  switch (key) {
    case "detail":
      openDetailPanel(row);
      break;
    case "edit":
      openEditModal(row);
      break;
    case "rotate":
      handleRotate(row);
      break;
    case "activate":
      handleActivate(row);
      break;
    case "deactivate":
      handleDeactivate(row);
      break;
    case "revoke":
      confirmRevoke(row);
      break;
    case "delete":
      confirmDelete(row);
      break;
  }
}
</script>

<template>
  <div class="api-key-table-feature">
    <!-- Filters (search input + selects + Apply/Refresh + count badge) -->
    <TfoFilterSection
      :title="t('settings.apiKeys.filters.title')"
      icon="filter"
      collapsible
    >
      <template #actions>
        <TfoBadge :variant="total > 0 ? 'success' : 'default'">
          {{ t('settings.apiKeys.table.countLabel', { n: total }) }}
        </TfoBadge>
        <div class="filter-buttons">
          <NButton
            type="primary"
            size="small"
            @click="handleSearch"
          >
            <template #icon>
              <TfoIcon icon="carbon:checkmark" />
            </template>
            {{ t('common.apply') }}
          </NButton>
          <NButton
            ghost
            size="small"
            class="filter-btn-ghost"
            @click="handleResetFilters"
          >
            <template #icon>
              <TfoIcon icon="carbon:restart" />
            </template>
            {{ t('common.refresh') }}
          </NButton>
          <n-button-group size="small">
            <n-button
              :type="viewMode === 'grid' ? 'primary' : 'default'"
              @click="viewMode = 'grid'"
            >
              <template #icon>
                <TfoIcon icon="carbon:grid" />
              </template>
              {{ t('common.grid') }}
            </n-button>
            <n-button
              :type="viewMode === 'table' ? 'primary' : 'default'"
              @click="viewMode = 'table'"
            >
              <template #icon>
                <TfoIcon icon="carbon:list" />
              </template>
              {{ t('common.table') }}
            </n-button>
            <n-button
              :type="viewMode === 'graph' ? 'primary' : 'default'"
              @click="viewMode = 'graph'"
            >
              <template #icon>
                <TfoIcon icon="carbon:network-4" />
              </template>
              {{ t('settings.apiKeys.view.graph') }}
            </n-button>
          </n-button-group>
        </div>
      </template>

      <div class="filter-row">
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:search" />
            {{ t('common.search') }}
          </label>
          <TfoTextInput
            v-model:value="searchQuery"
            :placeholder="t('settings.apiKeys.filters.searchByName')"
            size="small"
            clearable
            class="filter-select"
            @keyup.enter="handleSearch"
          >
            <template #prefix>
              <TfoIcon icon="carbon:search" />
            </template>
          </TfoTextInput>
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:status-change" />
            {{ t('settings.apiKeys.table.status') }}
          </label>
          <TfoSelect
            v-model:value="filterActive"
            :options="activeOptions"
            :placeholder="t('settings.apiKeys.table.status')"
            size="small"
            multiple
            clearable
            class="filter-select"
            @update:value="handleSearch"
          />
        </div>
        <div class="filter-item">
          <label class="filter-label">
            <TfoIcon icon="carbon:category" />
            {{ t('settings.apiKeys.filters.keyType') }}
          </label>
          <TfoSelect
            v-model:value="filterKeyType"
            :options="keyTypeOptions"
            :placeholder="t('settings.apiKeys.filters.keyType')"
            size="small"
            clearable
            class="filter-select"
            @update:value="handleSearch"
          />
        </div>
      </div>
    </TfoFilterSection>

    <!-- Grid View -->
    <div
      v-if="viewMode === 'grid'"
      class="grid-content"
    >
      <n-spin :show="loading">
        <div class="grid grid--3 apikey-grid">
          <TfoCard
            v-for="apiKey in filteredApiKeys"
            :key="apiKey.id"
            class="apikey-card"
            :title="apiKey.name"
            :icon="apiKey.keyType === 'service' ? 'carbon:api' : 'carbon:password'"
            @click="openDetailPanel(apiKey)"
          >
            <template #actions>
              <n-dropdown
                trigger="click"
                placement="bottom-end"
                :options="
                  getActionOptions(apiKey).map((opt) =>
                    opt.type === 'divider'
                      ? { type: 'divider', key: opt.key }
                      : {
                        label: opt.label,
                        key: opt.key,
                        icon: () => h(TfoIcon, { icon: opt.icon }),
                        disabled: opt.disabled,
                      },
                  )
                "
                @select="(key: string) => handleActionSelect(key, apiKey)"
              >
                <n-button
                  quaternary
                  circle
                  size="small"
                  @click.stop
                >
                  <template #icon>
                    <TfoIcon icon="carbon:overflow-menu-vertical" />
                  </template>
                </n-button>
              </n-dropdown>
            </template>

            <div class="apikey-card-body">
              <div
                v-if="apiKey.description"
                class="apikey-card-row apikey-card-desc"
              >
                {{ apiKey.description }}
              </div>
              <div class="apikey-card-row">
                <span class="apikey-card-label">{{ t('settings.apiKeys.table.type') }}</span>
                <TfoBadge
                  :variant="apiKey.keyType === 'service' ? 'warning' : 'info'"
                >
                  {{ API_KEY_TYPES[apiKey.keyType]?.label }}
                </TfoBadge>
              </div>
              <div class="apikey-card-row">
                <span class="apikey-card-label">{{ t('settings.apiKeys.table.lastUsed') }}</span>
                <span class="tfo-time-cell">{{
                  apiKey.lastUsedAt
                    ? formatDateTime(apiKey.lastUsedAt)
                    : t('settings.apiKeys.table.never')
                }}</span>
              </div>
              <div class="apikey-card-row">
                <span class="apikey-card-label">{{ t('settings.apiKeys.table.status') }}</span>
                <TfoBadge :variant="getStatusTagType(getApiKeyStatus(apiKey))">
                  {{ API_KEY_STATUS[getApiKeyStatus(apiKey)]?.label }}
                </TfoBadge>
              </div>
              <div class="apikey-card-row">
                <span class="apikey-card-label">{{ t('settings.apiKeys.table.organization') }}</span>
                <NTag
                  size="small"
                  :bordered="false"
                  :style="`background: ${getOrgColor(apiKey.organizationId).bg}; color: ${getOrgColor(apiKey.organizationId).color}; border: 1px solid ${getOrgColor(apiKey.organizationId).border};`"
                >
                  {{ getOrgName(apiKey.organizationId) }}
                </NTag>
              </div>
            </div>

            <template #foot>
              <div class="apikey-card-meta">
                <span class="meta-item">
                  <TfoIcon icon="carbon:data-check" />
                  {{ t('settings.apiKeys.table.calls', { n: apiKey.usageCount.toLocaleString() }) }}
                </span>
                <span class="meta-item">
                  <TfoIcon icon="carbon:speed" />
                  {{ apiKey.rateLimit ? `${apiKey.rateLimit}/min` : "—" }}
                </span>
              </div>
            </template>
          </TfoCard>
        </div>
        <div
          v-if="filteredApiKeys.length === 0 && !loading"
          class="empty-state"
        >
          <TfoIcon
            icon="carbon:password"
            class="empty-icon"
          />
          <p>{{ t('settings.apiKeys.table.noKeysFound') }}</p>
        </div>
      </n-spin>
    </div>

    <!-- Graph View — wrapped in a TFO Section Card (APM traces node-graph standard) -->
    <TfoSectionCard
      v-else-if="viewMode === 'graph'"
      :title="t('settings.apiKeys.graph.title')"
      :subtitle="t('settings.apiKeys.graph.subtitle')"
      icon="carbon:network-4"
      class="graph-content"
    >
      <n-spin :show="loading">
        <ApiKeyNodeGraph
          :api-keys="filteredApiKeys"
          :regions="regions"
          :organizations="organizations"
          :workspaces="workspaces"
          :tenants="tenants"
        />
      </n-spin>
    </TfoSectionCard>

    <!-- Table View — standard TfoDataTable (title/icon/searchable/exportable/show-count/scroll-x) -->
    <!-- datatableId: APK30001 -->
    <TfoDataTable
      v-else
      :title="t('settings.apiKeys.table.apiKeyList')"
      icon="carbon:api"
      :columns="columns"
      :data="apiKeys"
      :loading="loading"
      :row-key="(row: ApiKey) => row.id"
      :scroll-x="1400"
      remote
      :item-count="total"
      :page="page"
      :page-size="pageSize"
      exportable
      export-filename="api-keys"
      size="small"
      @update:page="handlePageChange"
      @update:page-size="handlePageSizeChange"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/api-keys/components/ApiKeyDataTable.scss"></style>
