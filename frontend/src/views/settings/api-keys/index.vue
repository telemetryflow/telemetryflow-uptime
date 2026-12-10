<script setup lang="ts">
/**
 * API Keys Management View
 * TASK-09: Frontend view for API Keys module
 *
 * Thin orchestrator — all section rendering is delegated to focused
 * components under ./components/. Shared list/modal state lives in
 * ./useApiKeysState.ts and is consumed directly by child components.
 */

import { onMounted } from "vue";
import { useI18n } from "vue-i18n";
import { NButton } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import TfoPageHeader from "@/platform/components/layout/TfoPageHeader.vue";
import {
  ApiKeyStatsCards,
  ApiKeyDataTable,
  ApiKeyCreateModal,
  ApiKeyEditModal,
  ApiKeyRotateModal,
  ApiKeyDetailPanel,
  ApiKeyCredentialsModal,
} from "./components";
import { useApiKeysState } from "./useApiKeysState";

const { t } = useI18n();

const {
  statCards,
  showDetailPanel,
  selectedDetailApiKey,
  organizations,
  workspaces,
  tenants,
  regions,
  showCredentialsModal,
  credentialsModalMode,
  pendingCredentials,
  fetchApiKeys,
  openCreateModal,
  closeCredentialsModal,
  handleDetailEdit,
  handleDetailRotate,
  handleDetailActivate,
  handleDetailDeactivate,
  handleDetailRevoke,
} = useApiKeysState();

onMounted(() => {
  fetchApiKeys();
});
</script>

<template>
  <div class="page api-keys-view">
    <!-- Header -->
    <TfoPageHeader
      :title="t('page.apiKeys.title')"
      icon="carbon:password"
      :subtitle="t('page.apiKeys.subtitle')"
    >
      <template #actions>
        <NButton
          type="primary"
          @click="openCreateModal"
        >
          <template #icon>
            <TfoIcon icon="carbon:add" />
          </template>
          {{ t('settings.apiKeys.actions.create') }}
        </NButton>
      </template>
    </TfoPageHeader>

    <!-- Statistics Cards -->
    <ApiKeyStatsCards :stat-cards="statCards" />

    <!-- Data Table (grid / graph / table) -->
    <ApiKeyDataTable />

    <!-- Create Modal -->
    <ApiKeyCreateModal />

    <!-- Edit Modal -->
    <ApiKeyEditModal />

    <!-- Rotated Key Modal -->
    <ApiKeyRotateModal />

    <!-- Detail Panel -->
    <ApiKeyDetailPanel
      v-model:show="showDetailPanel"
      :api-key="selectedDetailApiKey"
      :organizations="organizations"
      :workspaces="workspaces"
      :tenants="tenants"
      :regions="regions"
      @edit="handleDetailEdit"
      @rotate="handleDetailRotate"
      @activate="handleDetailActivate"
      @deactivate="handleDetailDeactivate"
      @revoke="handleDetailRevoke"
    />

    <!-- Credentials Modal (focused, ephemeral) -->
    <ApiKeyCredentialsModal
      :visible="showCredentialsModal"
      :mode="credentialsModalMode"
      :credentials="pendingCredentials"
      @close="closeCredentialsModal"
    />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/api-keys/index.scss"></style>
