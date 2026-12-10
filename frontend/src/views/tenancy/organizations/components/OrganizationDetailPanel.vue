<script setup lang="ts">
/**
 * Organization Detail Panel - Drawer View
 * Shows detailed organization information in a right-side panel
 * (TfoDetailPanel standard: direct-child #stats TfoStatCards, TfoKeyValueColor
 * body sections, TfoRawJsonSection, #foot Close — Uptime detail pattern).
 */

import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { NPopconfirm } from "naive-ui";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoKeyValueColor, { type ColorKeyValueRow } from "@/platform/components/tables/TfoKeyValueColor.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { TfoSectionLabel } from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import type { Organization, Region, Workspace, Tenant } from "@/types";
import { formatDateTime } from "@/utils/format";

const props = defineProps<{
  show: boolean;
  organization: Organization | null;
  regions: Region[];
  workspaces: Workspace[];
  tenants: Tenant[];
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
  edit: [organization: Organization];
  delete: [organization: Organization];
}>();

const layoutStore = useLayoutStore();
const { t } = useI18n();
watch(() => props.show, (val) => { layoutStore.toggleDetailPanel(val); }, { immediate: true });
watch(() => layoutStore.detailPanelOpen, (val) => { if (!val && props.show) emit("update:show", false); });

// Get the region for this organization
const organizationRegion = computed(() => {
  if (!props.organization) return null;
  return props.regions.find(r => r.id === props.organization?.regionId) || null;
});

// Get workspaces in this organization
const organizationWorkspaces = computed(() => {
  if (!props.organization) return [];
  return props.workspaces.filter(ws => ws.organizationId === props.organization?.id);
});

// Get tenants in this organization (via workspaces)
const organizationTenants = computed(() => {
  const wsIds = organizationWorkspaces.value.map(ws => ws.id);
  return props.tenants.filter(t => wsIds.includes(t.workspaceId));
});

// Basic info key/value rows (TfoKeyValueColor)
const basicInfoItems = computed<ColorKeyValueRow[]>(() => {
  if (!props.organization) return [];
  const items: ColorKeyValueRow[] = [
    { key: t("tenancy.orgs.detail.name"), value: props.organization.name, icon: "carbon:string-text", iconColor: "#6366f1" },
    { key: t("tenancy.orgs.detail.slug"), value: props.organization.slug, icon: "carbon:tag", iconColor: "#f59e0b", valueColor: "#f59e0b", mono: true },
  ];
  if (props.organization.description) {
    items.push({ key: t("tenancy.orgs.detail.description"), value: props.organization.description, icon: "carbon:document", iconColor: "#0ea5e9" });
  }
  items.push(
    { key: t("tenancy.orgs.detail.created"), value: formatDateTime(props.organization.createdAt), icon: "carbon:time", iconColor: "#94a3b8", mono: true },
  );
  if (props.organization.updatedAt) {
    items.push({ key: t("tenancy.orgs.detail.updated"), value: formatDateTime(props.organization.updatedAt), icon: "carbon:recently-viewed", iconColor: "#94a3b8", mono: true });
  }
  return items;
});

// Region info key/value rows
const regionInfoItems = computed<ColorKeyValueRow[]>(() => {
  if (!organizationRegion.value) return [];
  return [
    { key: t("tenancy.orgs.detail.name"), value: organizationRegion.value.name, icon: "carbon:location", iconColor: "#ef4444" },
    { key: t("tenancy.orgs.detail.code"), value: organizationRegion.value.code, icon: "carbon:code", iconColor: "#ef4444", valueColor: "#ef4444", mono: true },
  ];
});

const rawData = computed<Record<string, unknown>>(
  () => props.organization as unknown as Record<string, unknown>,
);
</script>

<template>
  <TfoDetailPanel
    :title="t('tenancy.orgs.detail.title')"
    icon="carbon:enterprise"
    :loading="!organization"
  >
    <template
      v-if="organization"
      #stats
    >
      <TfoStatCard
        :label="t('tenancy.orgs.detail.workspaces')"
        :value="String(organizationWorkspaces.length)"
        icon="carbon:workspace"
        accent="primary"
        size="small"
        value-color="#3b82f6"
      />
      <TfoStatCard
        :label="t('tenancy.orgs.detail.tenants')"
        :value="String(organizationTenants.length)"
        icon="carbon:user-multiple"
        accent="success"
        size="small"
        value-color="#22c55e"
      />
      <TfoStatCard
        :label="t('tenancy.orgs.detail.region')"
        :value="organizationRegion?.name || t('tenancy.orgs.detail.na')"
        icon="carbon:location"
        accent="warning"
        size="small"
        value-color="#f59e0b"
      />
      <TfoStatCard
        :label="t('tenancy.orgs.detail.slug')"
        :value="organization.slug"
        icon="carbon:tag"
        accent="info"
        size="small"
        value-color="#06b6d4"
      />
    </template>

    <template #foot>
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

    <template v-if="organization">
      <div class="detail-content">
        <!-- Organization Banner -->
        <div class="status-banner org-banner">
          <TfoIcon icon="enterprise" />
          <span><strong>{{ t('tenancy.orgs.detail.bannerLabel') }}</strong> - {{ organization.name }}</span>
        </div>

        <!-- Basic Information -->
        <TfoKeyValueColor
          :title="t('tenancy.orgs.section.basicInfo')"
          icon="carbon:information"
          :rows="basicInfoItems"
        />

        <!-- Region Information -->
        <TfoKeyValueColor
          v-if="organizationRegion"
          :title="t('tenancy.orgs.section.region')"
          icon="carbon:location"
          :rows="regionInfoItems"
        />

        <!-- Workspaces in Organization -->
        <div class="detail-section">
          <TfoSectionLabel
            icon="workspace"
            :label="t('tenancy.orgs.section.workspaces')"
            :count="organizationWorkspaces.length"
          />
          <div class="list-container">
            <div
              v-if="organizationWorkspaces.length === 0"
              class="empty-state"
            >
              <TfoIcon
                icon="workspace"
                class="empty-icon"
              />
              <span>{{ t('tenancy.orgs.detail.noWorkspaces') }}</span>
            </div>
            <div
              v-for="ws in organizationWorkspaces.slice(0, 5)"
              :key="ws.id"
              class="list-item"
            >
              <div class="list-item-icon">
                <TfoIcon icon="workspace" />
              </div>
              <div class="list-item-content">
                <div class="list-item-name">
                  {{ ws.name }}
                </div>
                <div class="list-item-meta">
                  {{ ws.slug }}
                </div>
              </div>
            </div>
            <div
              v-if="organizationWorkspaces.length > 5"
              class="list-more"
            >
              {{ t('tenancy.orgs.detail.moreWorkspaces', { n: organizationWorkspaces.length - 5 }) }}
            </div>
          </div>
        </div>

        <!-- Raw JSON -->
        <TfoRawJsonSection
          :data="rawData"
          :label="t('tenancy.orgs.detail.rawJsonTitle')"
          :title="t('tenancy.orgs.detail.viewRawJson')"
          icon="code"
          :default-open="false"
          class="tfo-rawjson-section detail-section"
        />

        <!-- Actions Card -->
        <div class="detail-section">
          <TfoSectionLabel
            icon="settings-adjust"
            :label="t('tenancy.orgs.section.actions')"
          />
          <div class="actions-card">
            <TfoButton
              variant="info"
              size="sm"
              @click="emit('edit', organization)"
            >
              <template #icon-left>
                <TfoIcon icon="edit" />
              </template>
              {{ t('tenancy.orgs.detail.edit') }}
            </TfoButton>
            <NPopconfirm @positive-click="emit('delete', organization)">
              <template #trigger>
                <TfoButton
                  variant="danger"
                  size="sm"
                >
                  <template #icon-left>
                    <TfoIcon icon="carbon:trash-can" />
                  </template>
                  {{ t('tenancy.orgs.detail.delete') }}
                </TfoButton>
              </template>
              {{ t('tenancy.orgs.detail.deleteConfirm') }}
            </NPopconfirm>
          </div>
        </div>
      </div>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/tenancy/organizations/components/OrganizationDetailPanel.scss"></style>
