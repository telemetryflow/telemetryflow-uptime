<script setup lang="ts">
/**
 * Workspace Detail Panel - Drawer View
 * Shows detailed workspace information in a right-side panel
 * (TfoDetailPanel standard: direct-child #stats TfoStatCards, TfoKeyValueColor
 * body sections, TfoRawJsonSection, #foot Close — Uptime detail pattern).
 */

import { computed, watch } from "vue";
import { useI18n } from "vue-i18n";
import { Icon } from "@iconify/vue";
import { NPopconfirm } from "naive-ui";
import TfoButton from "@/platform/components/buttons/TfoButton.vue";
import TfoDetailPanel from "@/platform/components/overlays/TfoDetailPanel.vue";
import TfoStatCard from "@/platform/components/cards/TfoStatCard.vue";
import TfoKeyValueColor, { type ColorKeyValueRow } from "@/platform/components/tables/TfoKeyValueColor.vue";
import TfoRawJsonSection from "@/platform/components/detail/TfoRawJsonSection.vue";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { TfoSectionLabel } from "@/platform";
import { useLayoutStore } from "@/platform/stores/layout";
import type { Workspace, Organization, Region, Tenant } from "@/types";
import { formatDateTime } from "@/utils/format";

const props = defineProps<{
  show: boolean;
  workspace: Workspace | null;
  organizations: Organization[];
  regions: Region[];
  tenants: Tenant[];
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
  edit: [workspace: Workspace];
  delete: [workspace: Workspace];
}>();

const layoutStore = useLayoutStore();
const { t } = useI18n();
watch(() => props.show, (val) => { layoutStore.toggleDetailPanel(val); }, { immediate: true });
watch(() => layoutStore.detailPanelOpen, (val) => { if (!val && props.show) emit("update:show", false); });

// Get the organization for this workspace
const workspaceOrganization = computed(() => {
  if (!props.workspace) return null;
  return (
    props.organizations.find(
      (org) => org.id === props.workspace?.organizationId,
    ) || null
  );
});

// Get the region for this workspace (via organization)
const workspaceRegion = computed(() => {
  if (!workspaceOrganization.value) return null;
  return (
    props.regions.find((r) => r.id === workspaceOrganization.value?.regionId) ||
    null
  );
});

// Get tenants in this workspace
const workspaceTenants = computed(() => {
  if (!props.workspace) return [];
  return props.tenants.filter((t) => t.workspaceId === props.workspace?.id);
});

// Basic info key/value rows (TfoKeyValueColor)
const basicInfoItems = computed<ColorKeyValueRow[]>(() => {
  if (!props.workspace) return [];
  const items: ColorKeyValueRow[] = [
    { key: t("tenancy.workspaces.detail.name"), value: props.workspace.name, icon: "carbon:string-text", iconColor: "#6366f1" },
    { key: t("tenancy.workspaces.detail.slug"), value: props.workspace.slug, icon: "carbon:tag", iconColor: "#3b82f6", valueColor: "#3b82f6", mono: true },
  ];
  if (props.workspace.description) {
    items.push({ key: t("tenancy.workspaces.detail.description"), value: props.workspace.description, icon: "carbon:document", iconColor: "#0ea5e9" });
  }
  items.push(
    { key: t("tenancy.workspaces.detail.created"), value: formatDateTime(props.workspace.createdAt), icon: "carbon:time", iconColor: "#94a3b8", mono: true },
  );
  if (props.workspace.updatedAt) {
    items.push({ key: t("tenancy.workspaces.detail.updated"), value: formatDateTime(props.workspace.updatedAt), icon: "carbon:recently-viewed", iconColor: "#94a3b8", mono: true });
  }
  return items;
});

// Organization info key/value rows
const organizationInfoItems = computed<ColorKeyValueRow[]>(() => {
  if (!workspaceOrganization.value) return [];
  return [
    { key: t("tenancy.workspaces.detail.name"), value: workspaceOrganization.value.name, icon: "carbon:enterprise", iconColor: "#8b5cf6" },
    { key: t("tenancy.workspaces.detail.slug"), value: workspaceOrganization.value.slug, icon: "carbon:tag", iconColor: "#8b5cf6", valueColor: "#8b5cf6", mono: true },
  ];
});

// Region info key/value rows
const regionInfoItems = computed<ColorKeyValueRow[]>(() => {
  if (!workspaceRegion.value) return [];
  return [
    { key: t("tenancy.workspaces.detail.name"), value: workspaceRegion.value.name, icon: "carbon:location", iconColor: "#ef4444" },
    { key: t("tenancy.workspaces.detail.code"), value: workspaceRegion.value.code, icon: "carbon:code", iconColor: "#ef4444", valueColor: "#ef4444", mono: true },
  ];
});

const rawData = computed<Record<string, unknown>>(
  () => props.workspace as unknown as Record<string, unknown>,
);
</script>

<template>
  <TfoDetailPanel
    :title="t('tenancy.workspaces.detail.title')"
    icon="carbon:workspace"
    :loading="!workspace"
  >
    <template
      v-if="workspace"
      #stats
    >
      <TfoStatCard
        size="small"
        :label="t('tenancy.workspaces.detail.tenants')"
        :value="String(workspaceTenants.length)"
        icon="carbon:user-multiple"
        accent="success"
        value-color="#22c55e"
      />
      <TfoStatCard
        size="small"
        :label="t('tenancy.workspaces.detail.organization')"
        :value="workspaceOrganization?.name || t('tenancy.workspaces.detail.na')"
        icon="carbon:enterprise"
        accent="default"
        value-color="#8b5cf6"
      />
      <TfoStatCard
        size="small"
        :label="t('tenancy.workspaces.detail.region')"
        :value="workspaceRegion?.name || t('tenancy.workspaces.detail.na')"
        icon="carbon:location"
        accent="warning"
        value-color="#f59e0b"
      />
      <TfoStatCard
        size="small"
        :label="t('tenancy.workspaces.detail.slug')"
        :value="workspace.slug"
        icon="carbon:tag"
        accent="info"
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

    <template v-if="workspace">
      <div class="detail-content">
        <!-- Workspace Banner -->
        <div class="status-banner workspace-banner">
          <Icon icon="carbon:workspace" />
          <span><strong>{{ t('tenancy.workspaces.detail.bannerLabel') }}</strong> - {{ workspace.name }}</span>
        </div>

        <!-- Basic Information -->
        <TfoKeyValueColor
          :title="t('tenancy.workspaces.section.basicInfo')"
          icon="carbon:information"
          :rows="basicInfoItems"
        />

        <!-- Organization Information -->
        <TfoKeyValueColor
          v-if="workspaceOrganization"
          :title="t('tenancy.workspaces.section.organization')"
          icon="carbon:enterprise"
          :rows="organizationInfoItems"
        />

        <!-- Region Information -->
        <TfoKeyValueColor
          v-if="workspaceRegion"
          :title="t('tenancy.workspaces.section.region')"
          icon="carbon:location"
          :rows="regionInfoItems"
        />

        <!-- Tenants in Workspace -->
        <div class="detail-section">
          <TfoSectionLabel
            icon="carbon:user-multiple"
            :label="t('tenancy.workspaces.section.tenants')"
            :count="workspaceTenants.length"
          />
          <div class="list-container">
            <div
              v-if="workspaceTenants.length === 0"
              class="empty-state"
            >
              <TfoIcon
                icon="carbon:user-multiple"
                class="empty-icon"
              />
              <span>{{ t('tenancy.workspaces.detail.noTenants') }}</span>
            </div>
            <div
              v-for="tenant in workspaceTenants.slice(0, 5)"
              :key="tenant.id"
              class="list-item"
            >
              <div class="list-item-icon">
                <TfoIcon icon="carbon:user-multiple" />
              </div>
              <div class="list-item-content">
                <div class="list-item-name">
                  {{ tenant.name }}
                </div>
                <div class="list-item-meta">
                  {{ tenant.slug }}
                </div>
              </div>
            </div>
            <div
              v-if="workspaceTenants.length > 5"
              class="list-more"
            >
              {{ t('tenancy.workspaces.detail.moreTenants', { n: workspaceTenants.length - 5 }) }}
            </div>
          </div>
        </div>

        <!-- Raw JSON -->
        <TfoRawJsonSection
          :data="rawData"
          :label="t('tenancy.workspaces.detail.rawJsonTitle')"
          :title="t('tenancy.workspaces.detail.viewRawJson')"
          icon="code"
          :default-open="false"
          class="tfo-rawjson-section detail-section"
        />

        <!-- Actions Card -->
        <div class="detail-section">
          <TfoSectionLabel
            icon="carbon:settings-adjust"
            :label="t('tenancy.workspaces.section.actions')"
          />
          <div class="actions-card">
            <TfoButton
              variant="info"
              size="sm"
              @click="emit('edit', workspace)"
            >
              <template #icon-left>
                <TfoIcon icon="carbon:edit" />
              </template>
              {{ t('tenancy.workspaces.detail.edit') }}
            </TfoButton>
            <NPopconfirm @positive-click="emit('delete', workspace)">
              <template #trigger>
                <TfoButton
                  variant="danger"
                  size="sm"
                >
                  <template #icon-left>
                    <TfoIcon icon="carbon:trash-can" />
                  </template>
                  {{ t('tenancy.workspaces.detail.delete') }}
                </TfoButton>
              </template>
              {{ t('tenancy.workspaces.detail.deleteConfirm') }}
            </NPopconfirm>
          </div>
        </div>
      </div>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/tenancy/workspaces/components/WorkspaceDetailPanel.scss"></style>
