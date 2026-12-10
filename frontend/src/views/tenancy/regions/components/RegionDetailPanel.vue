<script setup lang="ts">
/**
 * Region Detail Panel - Drawer View
 * Shows detailed region information in a right-side panel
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
import type { Region, Organization, Workspace, Tenant } from "@/types";
import { formatDateTime } from "@/utils/format";

const props = defineProps<{
  show: boolean;
  region: Region | null;
  organizations: Organization[];
  workspaces: Workspace[];
  tenants: Tenant[];
}>();

const emit = defineEmits<{
  "update:show": [value: boolean];
  edit: [region: Region];
  delete: [region: Region];
}>();

const layoutStore = useLayoutStore();
const { t } = useI18n();
watch(() => props.show, (val) => { layoutStore.toggleDetailPanel(val); }, { immediate: true });
watch(() => layoutStore.detailPanelOpen, (val) => { if (!val && props.show) emit("update:show", false); });

// Computed: organizations in this region
const regionOrganizations = computed(() => {
  if (!props.region) return [];
  return props.organizations.filter(org => org.regionId === props.region?.id);
});

// Computed: workspaces in this region (via organizations)
const regionWorkspaces = computed(() => {
  const orgIds = regionOrganizations.value.map(o => o.id);
  return props.workspaces.filter(ws => orgIds.includes(ws.organizationId));
});

// Computed: tenants in this region (via workspaces)
const regionTenants = computed(() => {
  const wsIds = regionWorkspaces.value.map(ws => ws.id);
  return props.tenants.filter(t => wsIds.includes(t.workspaceId));
});

// Region type based on code
const regionType = computed(() => {
  if (!props.region) return { label: t("tenancy.regions.type.unknown"), color: "#64748b", icon: "carbon:location" };
  const code = props.region.code.toLowerCase();
  if (code.includes("ap-")) return { label: t("tenancy.regions.type.asiaPacific"), color: "#22c55e", icon: "carbon:location" };
  if (code.includes("us-")) return { label: t("tenancy.regions.type.americas"), color: "#f59e0b", icon: "carbon:location" };
  if (code.includes("eu-")) return { label: t("tenancy.regions.type.europe"), color: "#3b82f6", icon: "carbon:location" };
  return { label: t("tenancy.regions.type.global"), color: "#8b5cf6", icon: "carbon:location" };
});

// Basic info key/value rows (TfoKeyValueColor)
const basicInfoItems = computed<ColorKeyValueRow[]>(() => {
  if (!props.region) return [];
  const items: ColorKeyValueRow[] = [
    { key: t("tenancy.regions.detail.name"), value: props.region.name, icon: "carbon:string-text", iconColor: "#6366f1" },
    { key: t("tenancy.regions.detail.code"), value: props.region.code, icon: "carbon:code", iconColor: regionType.value.color, valueColor: regionType.value.color, mono: true },
    { key: t("tenancy.regions.detail.regionType"), value: regionType.value.label, icon: "carbon:location", iconColor: regionType.value.color, valueColor: regionType.value.color },
  ];
  if (props.region.description) {
    items.push({ key: t("tenancy.regions.detail.description"), value: props.region.description, icon: "carbon:document", iconColor: "#0ea5e9" });
  }
  items.push(
    { key: t("tenancy.regions.detail.created"), value: formatDateTime(props.region.createdAt), icon: "carbon:time", iconColor: "#94a3b8", mono: true },
  );
  if (props.region.updatedAt) {
    items.push({ key: t("tenancy.regions.detail.updated"), value: formatDateTime(props.region.updatedAt), icon: "carbon:recently-viewed", iconColor: "#94a3b8", mono: true });
  }
  return items;
});

const rawData = computed<Record<string, unknown>>(
  () => props.region as unknown as Record<string, unknown>,
);
</script>

<template>
  <TfoDetailPanel
    :title="t('tenancy.regions.detail.title')"
    icon="carbon:location"
    :loading="!region"
  >
    <template
      v-if="region"
      #stats
    >
      <TfoStatCard
        :label="t('tenancy.regions.detail.organizations')"
        :value="String(regionOrganizations.length)"
        icon="carbon:enterprise"
        accent="default"
        size="small"
        value-color="#8b5cf6"
      />
      <TfoStatCard
        :label="t('tenancy.regions.detail.workspaces')"
        :value="String(regionWorkspaces.length)"
        icon="carbon:workspace"
        accent="primary"
        size="small"
        value-color="#3b82f6"
      />
      <TfoStatCard
        :label="t('tenancy.regions.detail.tenants')"
        :value="String(regionTenants.length)"
        icon="carbon:user-multiple"
        accent="success"
        size="small"
        value-color="#22c55e"
      />
      <TfoStatCard
        :label="t('tenancy.regions.detail.code')"
        :value="region.code"
        icon="carbon:code"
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

    <template v-if="region">
      <div class="detail-content">
        <!-- Region Type Banner -->
        <div
          class="status-banner"
          :style="{
            backgroundColor: regionType.color + '14',
            color: regionType.color,
            borderColor: regionType.color + '33',
          }"
        >
          <Icon icon="carbon:location" />
          <span><strong>{{ regionType.label.toUpperCase() }}</strong> - {{ region.name }}</span>
        </div>

        <!-- Basic Information -->
        <TfoKeyValueColor
          :title="t('tenancy.regions.section.basicInfo')"
          icon="carbon:information"
          :rows="basicInfoItems"
        />

        <!-- Organizations in Region -->
        <div class="detail-section">
          <TfoSectionLabel
            icon="enterprise"
            :label="t('tenancy.regions.section.organizations')"
            :count="regionOrganizations.length"
          />
          <div class="list-container">
            <div
              v-if="regionOrganizations.length === 0"
              class="empty-state"
            >
              <TfoIcon
                icon="enterprise"
                class="empty-icon"
              />
              <span>{{ t('tenancy.regions.detail.noOrganizations') }}</span>
            </div>
            <div
              v-for="org in regionOrganizations.slice(0, 5)"
              :key="org.id"
              class="list-item"
            >
              <div class="list-item-icon">
                <TfoIcon icon="enterprise" />
              </div>
              <div class="list-item-content">
                <div class="list-item-name">
                  {{ org.name }}
                </div>
                <div class="list-item-meta">
                  {{ org.slug }}
                </div>
              </div>
            </div>
            <div
              v-if="regionOrganizations.length > 5"
              class="list-more"
            >
              {{ t('tenancy.regions.detail.moreOrganizations', { n: regionOrganizations.length - 5 }) }}
            </div>
          </div>
        </div>

        <!-- Recent Workspaces -->
        <div class="detail-section">
          <TfoSectionLabel
            icon="workspace"
            :label="t('tenancy.regions.section.workspaces')"
            :count="regionWorkspaces.length"
          />
          <div class="list-container">
            <div
              v-if="regionWorkspaces.length === 0"
              class="empty-state"
            >
              <TfoIcon
                icon="workspace"
                class="empty-icon"
              />
              <span>{{ t('tenancy.regions.detail.noWorkspaces') }}</span>
            </div>
            <div
              v-for="ws in regionWorkspaces.slice(0, 5)"
              :key="ws.id"
              class="list-item"
            >
              <div class="list-item-icon workspace">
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
              v-if="regionWorkspaces.length > 5"
              class="list-more"
            >
              {{ t('tenancy.regions.detail.moreWorkspaces', { n: regionWorkspaces.length - 5 }) }}
            </div>
          </div>
        </div>

        <!-- Raw JSON -->
        <TfoRawJsonSection
          :data="rawData"
          :label="t('tenancy.regions.detail.rawJsonTitle')"
          :title="t('tenancy.regions.detail.viewRawJson')"
          icon="code"
          :default-open="false"
          class="tfo-rawjson-section detail-section"
        />

        <!-- Actions Card -->
        <div class="detail-section">
          <TfoSectionLabel
            icon="settings-adjust"
            :label="t('tenancy.regions.section.actions')"
          />
          <div class="actions-card">
            <TfoButton
              variant="info"
              size="sm"
              @click="emit('edit', region)"
            >
              <template #icon-left>
                <TfoIcon icon="edit" />
              </template>
              {{ t('tenancy.regions.detail.edit') }}
            </TfoButton>
            <NPopconfirm @positive-click="emit('delete', region)">
              <template #trigger>
                <TfoButton
                  variant="danger"
                  size="sm"
                >
                  <template #icon-left>
                    <TfoIcon icon="carbon:trash-can" />
                  </template>
                  {{ t('tenancy.regions.detail.delete') }}
                </TfoButton>
              </template>
              {{ t('tenancy.regions.detail.deleteConfirm') }}
            </NPopconfirm>
          </div>
        </div>
      </div>
    </template>
  </TfoDetailPanel>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/tenancy/regions/components/RegionDetailPanel.scss"></style>
