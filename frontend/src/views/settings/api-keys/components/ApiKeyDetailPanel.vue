<script setup lang="ts">
/**
 * API Key Detail Panel — TfoDetailPanel (Uptime right-panel design).
 * Stats row via #stats, body sections async-loaded, Close in #foot.
 */

import { computed, watch, defineAsyncComponent } from "vue";
import { useI18n } from "vue-i18n";
import TfoIcon from '@/platform/components/icons/TfoIcon.vue';
import { TfoSectionLabel } from "@/platform";

const { t } = useI18n();
import { NPopconfirm } from "naive-ui";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from '@/platform/components/cards/TfoStatCard.vue';
import { useLayoutStore } from "@/platform/stores/layout";
import type { ApiKey } from "@/types/apikey";
import type { Organization, Workspace, Tenant, Region } from "@/types";
import { API_KEY_TYPES, API_KEY_STATUS, getApiKeyStatus } from "@/types/apikey";

const ApiKeyDetailInfo = defineAsyncComponent(
  () => import("./api-key-detail/ApiKeyDetailInfo.vue"),
);
const ApiKeyDetailUsage = defineAsyncComponent(
  () => import("./api-key-detail/ApiKeyDetailUsage.vue"),
);
const ApiKeyDetailAccess = defineAsyncComponent(
  () => import("./api-key-detail/ApiKeyDetailAccess.vue"),
);

const props = defineProps<{
  show: boolean;
  apiKey: ApiKey | null;
  organizations: Organization[];
  workspaces: Workspace[];
  tenants: Tenant[];
  regions: Region[];
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
  edit: [apiKey: ApiKey];
  rotate: [apiKey: ApiKey];
  activate: [apiKey: ApiKey];
  deactivate: [apiKey: ApiKey];
  revoke: [apiKey: ApiKey];
}>();

// Bridge: sync show prop ↔ layout store (TfoDetailPanel open state)
const layoutStore = useLayoutStore();
watch(() => props.show, (val) => { layoutStore.toggleDetailPanel(val); }, { immediate: true });
watch(() => layoutStore.detailPanelOpen, (val) => { if (!val && props.show) emit("update:show", false); });

const panelTitle = computed(() =>
  props.apiKey ? props.apiKey.name : t('settings.apiKeys.detail.title'),
);

// Get status info
const statusInfo = computed(() => {
  if (!props.apiKey) return null;
  const status = getApiKeyStatus(props.apiKey);
  return API_KEY_STATUS[status];
});

// Get key type info
const keyTypeInfo = computed(() => {
  if (!props.apiKey) return null;
  return API_KEY_TYPES[props.apiKey.keyType];
});

// Check if revoked
const isRevoked = computed(() => {
  if (!props.apiKey) return false;
  return getApiKeyStatus(props.apiKey) === "revoked";
});
</script>

<template>
  <TfoDetailPanel
    v-if="show"
    :title="panelTitle"
    icon="carbon:password"
  >
    <!-- Stats row — direct children so the panel's 2-column grid applies -->
    <template v-if="apiKey" #stats>
      <TfoStatCard
        size="small"
        icon="carbon:activity"
        accent="primary"
        :label="t('settings.apiKeys.detail.stats.usageCount')"
        :value="apiKey.usageCount.toLocaleString()"
      />
      <TfoStatCard
        size="small"
        icon="carbon:meter"
        accent="warning"
        :label="t('settings.apiKeys.detail.stats.rateLimit')"
        :value="t('settings.apiKeys.detail.stats.rateLimitValue', { n: apiKey.rateLimit })"
      />
      <TfoStatCard
        size="small"
        :icon="apiKey.isActive ? 'carbon:checkmark-filled' : 'carbon:close-filled'"
        :accent="apiKey.isActive ? 'success' : 'error'"
        :label="t('settings.apiKeys.detail.stats.status')"
        :value="statusInfo?.label || t('settings.apiKeys.detail.stats.unknown')"
      />
      <TfoStatCard
        size="small"
        icon="carbon:catalog"
        accent="info"
        :label="t('settings.apiKeys.detail.stats.type')"
        :value="keyTypeInfo?.label || apiKey.keyType"
      />
    </template>

    <template v-if="apiKey">
      <!-- Banner + Basic Information + Organization (async chunk) -->
      <ApiKeyDetailInfo
        :api-key="apiKey"
        :organizations="organizations"
        :workspaces="workspaces"
      />

      <!-- Usage Statistics + Breakdown (async chunk) -->
      <ApiKeyDetailUsage
        :api-key="apiKey"
        :organizations="organizations"
        :workspaces="workspaces"
        :tenants="tenants"
        :regions="regions"
      />

      <!-- Permissions + Scopes + Timestamps (async chunk) -->
      <ApiKeyDetailAccess :api-key="apiKey" />

      <!-- Actions Card -->
      <div class="detail-section">
        <TfoSectionLabel
          icon="carbon:settings-adjust"
          :label="t('settings.apiKeys.detail.actionsLabel')"
        />
        <div class="actions-card">
          <TfoButton
            variant="info"
            size="sm"
            :disabled="isRevoked"
            @click="emit('edit', apiKey)"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:edit" />
            </template>
            {{ t('settings.apiKeys.detail.actions.edit') }}
          </TfoButton>
          <TfoButton
            variant="warning"
            size="sm"
            :disabled="isRevoked"
            @click="emit('rotate', apiKey)"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:renew" />
            </template>
            {{ t('settings.apiKeys.detail.actions.rotate') }}
          </TfoButton>
          <TfoButton
            v-if="apiKey.isActive"
            variant="secondary"
            size="sm"
            :disabled="isRevoked"
            @click="emit('deactivate', apiKey)"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:pause" />
            </template>
            {{ t('settings.apiKeys.detail.actions.deactivate') }}
          </TfoButton>
          <TfoButton
            v-else
            variant="success"
            size="sm"
            :disabled="isRevoked"
            @click="emit('activate', apiKey)"
          >
            <template #icon-left>
              <TfoIcon icon="carbon:play" />
            </template>
            {{ t('settings.apiKeys.detail.actions.activate') }}
          </TfoButton>
          <NPopconfirm @positive-click="emit('revoke', apiKey)">
            <template #trigger>
              <TfoButton
                variant="danger"
                size="sm"
                :disabled="isRevoked"
              >
                <template #icon-left>
                  <TfoIcon icon="carbon:trash-can" />
                </template>
                {{ t('settings.apiKeys.detail.actions.revoke') }}
              </TfoButton>
            </template>
            {{ t('settings.apiKeys.detail.revokeConfirm') }}
          </NPopconfirm>
        </div>
      </div>
    </template>

    <!-- Footer -->
    <template v-if="apiKey" #foot>
      <TfoButton
        variant="ghost"
        @click="layoutStore.toggleDetailPanel(false)"
      >
        <template #icon-left>
          <TfoIcon icon="carbon:close" :size="16" />
        </template>
        {{ t('common.close') }}
      </TfoButton>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/api-keys/components/ApiKeyDetailPanel.scss"></style>
