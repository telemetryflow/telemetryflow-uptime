<script setup lang="ts">
/**
 * Tenant Detail Panel - Drawer View
 * Shows detailed tenant information in a right-side panel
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
import type { Tenant, Workspace, Organization, Region } from "@/types";
import { formatDateTime } from "@/utils/format";

const props = defineProps<{
  show: boolean;
  tenant: Tenant | null;
  workspaces: Workspace[];
  organizations: Organization[];
  regions: Region[];
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
  edit: [tenant: Tenant];
  delete: [tenant: Tenant];
}>();

const layoutStore = useLayoutStore();
const { t } = useI18n();
watch(() => props.show, (val) => { layoutStore.toggleDetailPanel(val); }, { immediate: true });
watch(() => layoutStore.detailPanelOpen, (val) => { if (!val && props.show) emit("update:show", false); });

// Get the workspace for this tenant
const tenantWorkspace = computed(() => {
  if (!props.tenant) return null;
  return (
    props.workspaces.find((ws) => ws.id === props.tenant?.workspaceId) || null
  );
});

// Get the organization for this tenant (via workspace)
const tenantOrganization = computed(() => {
  if (!tenantWorkspace.value) return null;
  return (
    props.organizations.find(
      (org) => org.id === tenantWorkspace.value?.organizationId,
    ) || null
  );
});

// Get the region for this tenant (via organization)
const tenantRegion = computed(() => {
  if (!tenantOrganization.value) return null;
  return (
    props.regions.find((r) => r.id === tenantOrganization.value?.regionId) ||
    null
  );
});

// Basic info key/value rows (TfoKeyValueColor)
const basicInfoItems = computed<ColorKeyValueRow[]>(() => {
  if (!props.tenant) return [];
  const items: ColorKeyValueRow[] = [
    { key: t("tenancy.tenants.detail.name"), value: props.tenant.name, icon: "carbon:string-text", iconColor: "#6366f1" },
    { key: t("tenancy.tenants.detail.slug"), value: props.tenant.slug, icon: "carbon:tag", iconColor: "#22c55e", valueColor: "#22c55e", mono: true },
  ];
  if (props.tenant.description) {
    items.push({ key: t("tenancy.tenants.detail.description"), value: props.tenant.description, icon: "carbon:document", iconColor: "#0ea5e9" });
  }
  items.push(
    { key: t("tenancy.tenants.detail.created"), value: formatDateTime(props.tenant.createdAt), icon: "carbon:time", iconColor: "#94a3b8", mono: true },
  );
  if (props.tenant.updatedAt) {
    items.push({ key: t("tenancy.tenants.detail.updated"), value: formatDateTime(props.tenant.updatedAt), icon: "carbon:recently-viewed", iconColor: "#94a3b8", mono: true });
  }
  return items;
});

// Workspace info key/value rows
const workspaceInfoItems = computed<ColorKeyValueRow[]>(() => {
  if (!tenantWorkspace.value) return [];
  const items: ColorKeyValueRow[] = [
    { key: t("tenancy.tenants.detail.name"), value: tenantWorkspace.value.name, icon: "carbon:workspace", iconColor: "#3b82f6" },
    { key: t("tenancy.tenants.detail.slug"), value: tenantWorkspace.value.slug, icon: "carbon:tag", iconColor: "#3b82f6", valueColor: "#3b82f6", mono: true },
  ];
  if (tenantWorkspace.value.description) {
    items.push({ key: t("tenancy.tenants.detail.description"), value: tenantWorkspace.value.description, icon: "carbon:document", iconColor: "#0ea5e9" });
  }
  return items;
});

// Organization info key/value rows
const organizationInfoItems = computed<ColorKeyValueRow[]>(() => {
  if (!tenantOrganization.value) return [];
  return [
    { key: t("tenancy.tenants.detail.name"), value: tenantOrganization.value.name, icon: "carbon:enterprise", iconColor: "#8b5cf6" },
    { key: t("tenancy.tenants.detail.slug"), value: tenantOrganization.value.slug, icon: "carbon:tag", iconColor: "#8b5cf6", valueColor: "#8b5cf6", mono: true },
  ];
});

// Region info key/value rows
const regionInfoItems = computed<ColorKeyValueRow[]>(() => {
  if (!tenantRegion.value) return [];
  return [
    { key: t("tenancy.tenants.detail.name"), value: tenantRegion.value.name, icon: "carbon:location", iconColor: "#ef4444" },
    { key: t("tenancy.tenants.detail.code"), value: tenantRegion.value.code, icon: "carbon:code", iconColor: "#ef4444", valueColor: "#ef4444", mono: true },
  ];
});

const rawData = computed<Record<string, unknown>>(
  () => props.tenant as unknown as Record<string, unknown>,
);
</script>

<template>
  <TfoDetailPanel
    :title="t('tenancy.tenants.detail.title')"
    icon="carbon:user-multiple"
    :loading="!tenant"
  >
    <template
      v-if="tenant"
      #stats
    >
      <TfoStatCard
        size="small"
        :label="t('tenancy.tenants.detail.workspace')"
        :value="tenantWorkspace?.name || t('tenancy.tenants.detail.na')"
        icon="carbon:workspace"
        accent="primary"
        value-color="#3b82f6"
      />
      <TfoStatCard
        size="small"
        :label="t('tenancy.tenants.detail.organization')"
        :value="tenantOrganization?.name || t('tenancy.tenants.detail.na')"
        icon="carbon:enterprise"
        accent="default"
        value-color="#8b5cf6"
      />
      <TfoStatCard
        size="small"
        :label="t('tenancy.tenants.detail.region')"
        :value="tenantRegion?.name || t('tenancy.tenants.detail.na')"
        icon="carbon:location"
        accent="warning"
        value-color="#f59e0b"
      />
      <TfoStatCard
        size="small"
        :label="t('tenancy.tenants.detail.slug')"
        :value="tenant.slug"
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

    <template v-if="tenant">
      <div class="detail-content">
        <!-- Tenant Banner -->
        <div class="status-banner tenant-banner">
          <Icon icon="carbon:user-multiple" />
          <span><strong>{{ t('tenancy.tenants.detail.bannerLabel') }}</strong> - {{ tenant.name }}</span>
        </div>

        <!-- Basic Information -->
        <TfoKeyValueColor
          :title="t('tenancy.tenants.section.basicInfo')"
          icon="carbon:information"
          :rows="basicInfoItems"
        />

        <!-- Workspace Information -->
        <TfoKeyValueColor
          v-if="tenantWorkspace"
          :title="t('tenancy.tenants.section.workspace')"
          icon="carbon:workspace"
          :rows="workspaceInfoItems"
        />

        <!-- Organization Information -->
        <TfoKeyValueColor
          v-if="tenantOrganization"
          :title="t('tenancy.tenants.section.organization')"
          icon="carbon:enterprise"
          :rows="organizationInfoItems"
        />

        <!-- Region Information -->
        <TfoKeyValueColor
          v-if="tenantRegion"
          :title="t('tenancy.tenants.section.region')"
          icon="carbon:location"
          :rows="regionInfoItems"
        />

        <!-- Raw JSON -->
        <TfoRawJsonSection
          :data="rawData"
          :label="t('tenancy.tenants.detail.rawJsonTitle')"
          :title="t('tenancy.tenants.detail.viewRawJson')"
          icon="code"
          :default-open="false"
          class="tfo-rawjson-section detail-section"
        />

        <!-- Actions Card -->
        <div class="detail-section">
          <TfoSectionLabel
            icon="carbon:settings-adjust"
            :label="t('tenancy.tenants.section.actions')"
          />
          <div class="actions-card">
            <TfoButton
              variant="info"
              size="sm"
              @click="emit('edit', tenant)"
            >
              <template #icon-left>
                <TfoIcon icon="carbon:edit" />
              </template>
              {{ t('tenancy.tenants.detail.edit') }}
            </TfoButton>
            <NPopconfirm @positive-click="emit('delete', tenant)">
              <template #trigger>
                <TfoButton
                  variant="danger"
                  size="sm"
                >
                  <template #icon-left>
                    <TfoIcon icon="carbon:trash-can" />
                  </template>
                  {{ t('tenancy.tenants.detail.delete') }}
                </TfoButton>
              </template>
              {{ t('tenancy.tenants.detail.deleteConfirm') }}
            </NPopconfirm>
          </div>
        </div>
      </div>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/tenancy/tenants/components/TenantDetailPanel.scss"></style>
