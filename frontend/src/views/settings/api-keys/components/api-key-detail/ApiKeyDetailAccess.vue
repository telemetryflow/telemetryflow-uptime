<script setup lang="ts">
// Async-loaded section of ApiKeyDetailPanel: permissions, scopes, and
// timestamps key-value tables (TfoKeyValueColor standard).
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import { NTag } from "naive-ui";
import type { ApiKey } from "@/types/apikey";
import { API_KEY_PERMISSIONS, API_KEY_SCOPES } from "@/types/apikey";
import { formatDateTime } from "@/utils/format";

const { t } = useI18n();

const props = defineProps<{
  apiKey: ApiKey;
}>();

// Permission rows: code (colorful label) → label tag.
const permissionRows = computed(() =>
  props.apiKey.permissions.map((perm) => {
    const found = API_KEY_PERMISSIONS.find((p) => p.value === perm);
    return {
      key: perm,
      value: found ? found.label : perm,
      icon: "carbon:locked",
      iconColor: "#3b82f6",
      slot: "perm",
    };
  }),
);

// Scope rows: code (colorful label) → label tag.
const scopeRows = computed(() =>
  props.apiKey.scopes.map((scope) => {
    const found = API_KEY_SCOPES.find((s) => s.value === scope);
    return {
      key: scope,
      value: found ? found.label : scope,
      icon: "carbon:catalog",
      iconColor: "#22c55e",
      slot: "scope",
    };
  }),
);

// Timestamp rows: colorful label + mono datetime value (revoked → red).
const timestampRows = computed(() => {
  const rows = [
    {
      key: t("settings.apiKeys.detail.timestamps.created"),
      value: formatDateTime(props.apiKey.createdAt),
      icon: "carbon:calendar-add",
      iconColor: "#22c55e",
      mono: true,
    },
  ];
  if (props.apiKey.updatedAt) {
    rows.push({
      key: t("settings.apiKeys.detail.timestamps.updated"),
      value: formatDateTime(props.apiKey.updatedAt),
      icon: "carbon:edit",
      iconColor: "#3b82f6",
      mono: true,
    } as (typeof rows)[number]);
  }
  if (props.apiKey.expiresAt) {
    rows.push({
      key: t("settings.apiKeys.detail.timestamps.expires"),
      value: formatDateTime(props.apiKey.expiresAt),
      icon: "carbon:time",
      iconColor: "#f59e0b",
      mono: true,
    } as (typeof rows)[number]);
  }
  if (props.apiKey.revokedAt) {
    rows.push({
      key: t("settings.apiKeys.detail.timestamps.revoked"),
      value: formatDateTime(props.apiKey.revokedAt),
      icon: "carbon:close-outline",
      iconColor: "#ef4444",
      valueColor: "#ef4444",
      mono: true,
    } as (typeof rows)[number]);
  }
  return rows;
});
</script>

<template>
  <!-- Permissions -->
  <div class="detail-section">
    <TfoKeyValueColor
      :title="t('settings.apiKeys.detail.sections.permissions')"
      icon="carbon:locked"
      :rows="permissionRows"
      :empty-text="t('settings.apiKeys.detail.empty.noPermissions')"
    >
      <template #value-perm="{ row }">
        <NTag size="small" :bordered="false" type="info">{{ row.value }}</NTag>
      </template>
    </TfoKeyValueColor>
  </div>

  <!-- Scopes -->
  <div class="detail-section">
    <TfoKeyValueColor
      :title="t('settings.apiKeys.detail.sections.scopes')"
      icon="carbon:catalog"
      :rows="scopeRows"
      :empty-text="t('settings.apiKeys.detail.empty.noScopes')"
    >
      <template #value-scope="{ row }">
        <NTag size="small" :bordered="false" type="success">{{ row.value }}</NTag>
      </template>
    </TfoKeyValueColor>
  </div>

  <!-- Timestamps -->
  <div class="detail-section">
    <TfoKeyValueColor
      :title="t('settings.apiKeys.detail.sections.timestamps')"
      icon="carbon:time"
      :rows="timestampRows"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/api-keys/components/ApiKeyDetailPanel.scss"></style>
