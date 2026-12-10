<script setup lang="ts">
// Async-loaded section of ApiKeyDetailPanel: usage statistics + per-level
// usage breakdown.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import TfoKeyValueColor from "@/platform/components/tables/TfoKeyValueColor.vue";
import { TfoSectionLabel } from "@/platform";
import TfoUsageMeter from "@/platform/components/data/TfoUsageMeter.vue";
import type { UsageMeterItem } from "@/platform/components/data/TfoUsageMeter.vue";
import { NProgress } from "naive-ui";
import type { ApiKey } from "@/types/apikey";
import type { Organization, Workspace, Tenant, Region } from "@/types";
import { formatDateTime } from "@/utils/format";

const { t } = useI18n();

const props = defineProps<{
  apiKey: ApiKey;
  organizations: Organization[];
  workspaces: Workspace[];
  tenants: Tenant[];
  regions: Region[];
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

// Get tenant for this API key (via workspace)
const apiKeyTenant = computed(() => {
  if (!props.apiKey.workspaceId) return null;
  return (
    props.tenants.find((t) => t.workspaceId === props.apiKey.workspaceId) ||
    null
  );
});

// Get region for this API key (via organization)
const apiKeyRegion = computed(() => {
  if (!apiKeyOrganization.value?.regionId) return null;
  return (
    props.regions.find((r) => r.id === apiKeyOrganization.value?.regionId) ||
    null
  );
});

// Mock usage data per level (in real app, this would come from API)
const usageByLevel = computed(() => {
  // Generate mock usage data based on API key usage count
  const totalUsage = props.apiKey.usageCount;
  const regionUsage = Math.floor(totalUsage * 1.0); // 100% at region level
  const orgUsage = Math.floor(totalUsage * 1.0); // 100% at org level
  const workspaceUsage = Math.floor(totalUsage * 0.85); // 85% at workspace level
  const tenantUsage = Math.floor(totalUsage * 0.7); // 70% at tenant level

  return {
    region: {
      name: apiKeyRegion.value?.name || t("settings.apiKeys.detail.usage.unknownRegion"),
      usage: regionUsage,
      percentage: 100,
    },
    organization: {
      name: apiKeyOrganization.value?.name || t("settings.apiKeys.detail.usage.unknownOrg"),
      usage: orgUsage,
      percentage: 100,
    },
    workspace: {
      name: apiKeyWorkspace.value?.name || t("settings.apiKeys.detail.usage.unknownWorkspace"),
      usage: workspaceUsage,
      percentage:
        totalUsage > 0 ? Math.round((workspaceUsage / totalUsage) * 100) : 85,
    },
    tenant: {
      name: apiKeyTenant.value?.name || t("settings.apiKeys.detail.usage.unknownTenant"),
      usage: tenantUsage,
      percentage:
        totalUsage > 0 ? Math.round((tenantUsage / totalUsage) * 100) : 70,
    },
  };
});

// Usage percentage (assuming rate limit is per minute)
const usagePercentage = computed(() => {
  // This is a simple representation - actual calculation depends on your metrics
  return Math.min(
    (props.apiKey.usageCount / (props.apiKey.rateLimit * 60 * 24)) * 100,
    100,
  );
});

// Per-level breakdown rows for the TfoUsageMeter standard component.
const breakdownItems = computed<UsageMeterItem[]>(() => {
  const b = usageByLevel.value;
  return [
    {
      icon: "carbon:location",
      color: "#ef4444",
      name: b.region.name,
      type: t("settings.apiKeys.detail.usage.regionLevel"),
      value: b.region.usage.toLocaleString(),
      percentage: b.region.percentage,
    },
    {
      icon: "carbon:enterprise",
      color: "#f59e0b",
      name: b.organization.name,
      type: t("settings.apiKeys.detail.usage.orgLevel"),
      value: b.organization.usage.toLocaleString(),
      percentage: b.organization.percentage,
    },
    {
      icon: "carbon:workspace",
      color: "#3b82f6",
      name: b.workspace.name,
      type: t("settings.apiKeys.detail.usage.workspaceLevel"),
      value: b.workspace.usage.toLocaleString(),
      percentage: b.workspace.percentage,
    },
    {
      icon: "carbon:user-multiple",
      color: "#22c55e",
      name: b.tenant.name,
      type: t("settings.apiKeys.detail.usage.tenantLevel"),
      value: b.tenant.usage.toLocaleString(),
      percentage: b.tenant.percentage,
    },
  ];
});

// Colorful key–value rows for usage statistics.
const statsRows = computed(() => [
  {
    key: t("settings.apiKeys.detail.usage.totalCalls"),
    value: props.apiKey.usageCount.toLocaleString(),
    icon: "carbon:analytics",
    iconColor: "#3b82f6",
    slot: "totalCalls",
  },
  {
    key: t("settings.apiKeys.detail.usage.rateLimit"),
    value: t("settings.apiKeys.detail.usage.rateLimitValue", {
      n: props.apiKey.rateLimit.toLocaleString(),
    }),
    icon: "carbon:meter",
    iconColor: "#f59e0b",
  },
  {
    key: t("settings.apiKeys.detail.usage.lastUsed"),
    value: props.apiKey.lastUsedAt
      ? formatDateTime(props.apiKey.lastUsedAt)
      : t("settings.apiKeys.detail.usage.neverUsed"),
    icon: "carbon:time",
    iconColor: "#8b5cf6",
    mono: !!props.apiKey.lastUsedAt,
    valueColor: props.apiKey.lastUsedAt ? undefined : "var(--text-tertiary)",
  },
  {
    key: t("settings.apiKeys.detail.usage.usage"),
    value: "",
    icon: "carbon:chart-line",
    iconColor: "#22c55e",
    slot: "usage",
  },
]);
</script>

<template>
  <!-- Usage Statistics -->
  <div class="detail-section">
    <TfoKeyValueColor
      :title="t('settings.apiKeys.detail.usage.statistics')"
      icon="carbon:analytics"
      :rows="statsRows"
    >
      <template #value-totalCalls="{ row }">
        <strong>{{ row.value }}</strong>
      </template>
      <template #value-usage>
        <NProgress
          type="line"
          :percentage="usagePercentage"
          :show-indicator="false"
          :height="8"
          :border-radius="4"
          :color="
            usagePercentage > 80
              ? '#ef4444'
              : usagePercentage > 50
                ? '#f59e0b'
                : '#22c55e'
          "
        />
      </template>
    </TfoKeyValueColor>
  </div>

  <!-- Usage Breakdown by Level -->
  <div
    v-if="usageByLevel"
    class="detail-section"
  >
    <TfoSectionLabel
      icon="carbon:tree-view"
      :label="t('settings.apiKeys.detail.usage.breakdown')"
    />
    <TfoUsageMeter :items="breakdownItems" />
  </div>
</template>

<style scoped lang="scss" src="@/styles/sfc/views/settings/api-keys/components/ApiKeyDetailPanel.scss"></style>
