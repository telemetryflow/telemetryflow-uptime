<script setup lang="ts">
// Async-loaded section of ApiKeyDetailPanel: banner + basic information +
// organization/workspace key-value tables (TfoKeyValueColor standard).
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import { NTag } from "naive-ui";

const { t } = useI18n();
import type { ApiKey } from "@/types/apikey";
import type { Organization, Workspace } from "@/types";
import {
  API_KEY_TYPES,
  API_KEY_STATUS,
  getApiKeyStatus,
  formatApiKeyDisplay,
} from "@/types/apikey";
import { getEntityColor, getEntityColorByIndex } from "@/utils/tag-colors";

const props = defineProps<{
  apiKey: ApiKey;
  organizations: Organization[];
  workspaces: Workspace[];
}>();

// Get organization for this API key
const apiKeyOrganization = computed(() => {
  return (
    props.organizations.find((o) => o.id === props.apiKey.organizationId) ||
    null
  );
});

// Get workspace for this API key (optional)
const apiKeyWorkspace = computed(() => {
  if (!props.apiKey.workspaceId) return null;
  return (
    props.workspaces.find((w) => w.id === props.apiKey.workspaceId) || null
  );
});

// Get status info
const statusInfo = computed(() => API_KEY_STATUS[getApiKeyStatus(props.apiKey)]);

// Get status type for tag
const statusTagType = computed(() => {
  if (!statusInfo.value) return "default";
  const colorMap: Record<string, "success" | "error" | "warning" | "default"> =
    {
      success: "success",
      error: "error",
      warning: "warning",
      default: "default",
    };
  return colorMap[statusInfo.value.color] || "default";
});

// Get key type info
const keyTypeInfo = computed(() => API_KEY_TYPES[props.apiKey.keyType]);

// Organization tag color using shared entity colors
const orgTagColor = computed(() => {
  if (!props.apiKey) return getEntityColorByIndex(0);
  return getEntityColor(props.apiKey.organizationId, props.organizations);
});

// Workspace tag color using shared entity colors
const wsTagColor = computed(() => {
  if (!props.apiKey.workspaceId) return getEntityColorByIndex(1);
  return getEntityColor(props.apiKey.workspaceId, props.workspaces);
});

// Colorful key–value rows (svg icon + colorful label per row). Values that
// carry a tag/badge design are rendered through named slots to keep them.
const basicRows = computed(() => {
  const rows = [
    {
      key: t("settings.apiKeys.detail.info.name"),
      value: props.apiKey.name,
      icon: "carbon:tag",
      iconColor: "#3b82f6",
      slot: "name",
    },
    {
      key: t("settings.apiKeys.detail.info.keyHint"),
      value: formatApiKeyDisplay(props.apiKey),
      icon: "carbon:password",
      iconColor: "#8b5cf6",
      mono: true,
    },
  ];
  if (props.apiKey.description) {
    rows.push({
      key: t("settings.apiKeys.detail.info.description"),
      value: props.apiKey.description,
      icon: "carbon:document",
      iconColor: "#06b6d4",
    } as (typeof rows)[number]);
  }
  rows.push(
    {
      key: t("settings.apiKeys.detail.info.type"),
      value: keyTypeInfo.value?.label ?? props.apiKey.keyType,
      icon: "carbon:category",
      iconColor: "#f59e0b",
      slot: "type",
    } as (typeof rows)[number],
    {
      key: t("settings.apiKeys.detail.info.status"),
      value: statusInfo.value?.label ?? "",
      icon: "carbon:dot-mark",
      iconColor: "#22c55e",
      slot: "status",
    } as (typeof rows)[number],
  );
  return rows;
});

const orgRows = computed(() => {
  const rows = [
    {
      key: t("settings.apiKeys.detail.info.organization"),
      value:
        apiKeyOrganization.value?.name ||
        t("settings.apiKeys.detail.stats.unknown"),
      icon: "carbon:enterprise",
      iconColor: "#6366f1",
      slot: "org",
    },
  ];
  if (apiKeyWorkspace.value) {
    rows.push({
      key: t("settings.apiKeys.detail.info.workspace"),
      value: apiKeyWorkspace.value.name,
      icon: "carbon:workspace",
      iconColor: "#ec4899",
      slot: "ws",
    } as (typeof rows)[number]);
  }
  return rows;
});
</script>

<template>
  <!-- API Key Banner -->
  <div
    class="status-banner"
    :class="[
      statusTagType === 'success'
        ? 'banner-success'
        : statusTagType === 'error'
          ? 'banner-error'
          : 'banner-warning',
    ]"
  >
    <TfoIcon icon="carbon:password" />
    <span><strong>{{ t('settings.apiKeys.detail.banner') }}</strong> - {{ apiKey.name }}</span>
  </div>

  <!-- Basic Information -->
  <div class="detail-section">
    <TfoKeyValueColor
      :title="t('settings.apiKeys.detail.info.basicInfo')"
      icon="carbon:information"
      :rows="basicRows"
    >
      <template #value-name="{ row }">
        <strong>{{ row.value }}</strong>
      </template>
      <template #value-type>
        <NTag
          size="small"
          :type="apiKey.keyType === 'service' ? 'warning' : 'info'"
          :bordered="false"
        >
          {{ keyTypeInfo?.label }}
        </NTag>
      </template>
      <template #value-status>
        <NTag
          size="small"
          :type="statusTagType"
          :bordered="false"
        >
          {{ statusInfo?.label }}
        </NTag>
      </template>
    </TfoKeyValueColor>
  </div>

  <!-- Organization & Workspace -->
  <div class="detail-section">
    <TfoKeyValueColor
      :title="t('settings.apiKeys.detail.info.organization')"
      icon="carbon:enterprise"
      :rows="orgRows"
    >
      <template #value-org>
        <NTag
          size="small"
          :bordered="false"
          :style="`background: ${orgTagColor.bg}; color: ${orgTagColor.color}; border: 1px solid ${orgTagColor.border}; font-weight: 600;`"
        >
          {{ apiKeyOrganization?.name || t('settings.apiKeys.detail.stats.unknown') }}
        </NTag>
      </template>
      <template #value-ws>
        <NTag
          v-if="apiKeyWorkspace"
          size="small"
          :bordered="false"
          :style="`background: ${wsTagColor.bg}; color: ${wsTagColor.color}; border: 1px solid ${wsTagColor.border}; font-weight: 600;`"
        >
          {{ apiKeyWorkspace.name }}
        </NTag>
      </template>
    </TfoKeyValueColor>
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/api-keys/components/ApiKeyDetailPanel.scss"></style>
