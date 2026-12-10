import { ref, computed } from "vue";
import { useI18n } from "vue-i18n";
import { useMessage, useDialog } from "naive-ui";
import type {
  SelectOption,
} from "naive-ui";
import { apiKeysApi } from "@/api/apikeys";
import { organizationsApi } from "@/api/organizations";
import { workspacesApi } from "@/api/workspaces";
import { tenantsApi } from "@/api/tenants";
import { regionsApi } from "@/api/regions";
import type { Organization, Workspace, Tenant, Region } from "@/types";
import type {
  ApiKey,
  ApiKeyType,
  ListApiKeysQuery,
} from "@/types/apikey";
import {
  API_KEY_TYPES,
  API_KEY_STATUS,
  getApiKeyStatus,
  formatApiKeyDisplay,
} from "@/types/apikey";
import { useStatPanelsFromRegistry } from "@/composables/useStatPanelsFromRegistry";
import { usePagination } from "@/composables/usePagination";
import { getEntityColor } from "@/utils/tag-colors";
import { formatDateTime } from "@/utils/format";
import { exportToCSV, exportToJSON, getExportFilename } from "@/utils/export";

// ==================== MODULE-LEVEL STATE (singleton) ====================

const apiKeys = ref<ApiKey[]>([]);
const organizations = ref<Organization[]>([]);
const workspaces = ref<Workspace[]>([]);
const tenants = ref<Tenant[]>([]);
const regions = ref<Region[]>([]);
const loading = ref(false);
const total = ref(0);
const page = ref(1);
const pageSize = ref(10);

// View mode: 'grid', 'table', or 'graph'
const viewMode = ref<"grid" | "table" | "graph">("table");

// Detail Panel
const showDetailPanel = ref(false);
const selectedDetailApiKey = ref<ApiKey | null>(null);

// Filters (status is multi-select; empty array = all)
const searchQuery = ref("");
const filterActive = ref<string[]>([]);
const filterKeyType = ref<ApiKeyType | null>(null);

// Modal visibility flags
const showCreateModal = ref(false);
const showEditModal = ref(false);
const showRotatedKeyModal = ref(false);
const showCredentialsModal = ref(false);

// Modal context
const editingKey = ref<ApiKey | null>(null);
const createdKeys = ref<{
  rawApiKeyId: string;
  rawApiKeySecret: string;
  rawEncryptKey: string;
} | null>(null);
const rotatedKeys = ref<{
  apiKeyId: string;
  rawApiKeySecret: string;
  rawEncryptKey: string;
} | null>(null);
const credentialsModalMode = ref<"create" | "rotate">("create");
const pendingCredentials = ref<{
  apiKeyId?: string;
  apiKeySecret: string;
  encryptionKey: string;
} | null>(null);

// ==================== STATISTICS ====================

const totalKeysCount = computed(() => total.value);
const activeKeysCount = computed(
  () => apiKeys.value.filter((k) => k.isActive && !k.revokedAt).length,
);
const expiredKeysCount = computed(
  () =>
    apiKeys.value.filter(
      (k) => k.isExpired || (k.expiresAt && k.expiresAt < Date.now()),
    ).length,
);
const revokedKeysCount = computed(
  () => apiKeys.value.filter((k) => !!k.revokedAt).length,
);

// Stat panels from registry (APK20001-APK20004)
const statCards = useStatPanelsFromRegistry(
  ["APK20001", "APK20002", "APK20003", "APK20004"],
  {
    APK20001: totalKeysCount,
    APK20002: activeKeysCount,
    APK20003: expiredKeysCount,
    APK20004: revokedKeysCount,
  },
  undefined,
  { sizeOverride: "default" },
);

// Side-effect call preserved from original code
usePagination(10);

// ==================== HELPERS ====================

function getOrgColor(orgId: string) {
  return getEntityColor(orgId, organizations.value);
}

function getStatusTagType(
  status: string,
): "success" | "error" | "warning" | "default" {
  const typeMap: Record<string, "success" | "error" | "warning" | "default"> = {
    success: "success",
    error: "error",
    warning: "warning",
    default: "default",
  };
  return (
    typeMap[API_KEY_STATUS[status as keyof typeof API_KEY_STATUS]?.color] ||
    "default"
  );
}

// ==================== COMPOSABLE ====================

export function useApiKeysState() {
  const { t } = useI18n();
  const message = useMessage();
  const dialog = useDialog();

  const activeOptions = computed<SelectOption[]>(() => [
    { label: t("settings.apiKeys.filters.activeOnly"), value: "true" },
    { label: t("settings.apiKeys.filters.inactiveOnly"), value: "false" },
  ]);

  const keyTypeOptions = computed<SelectOption[]>(() => [
    { label: t("settings.apiKeys.filters.allTypes"), value: null as unknown as string },
    ...Object.entries(API_KEY_TYPES).map(([key, val]) => ({
      label: val.label,
      value: key as ApiKeyType,
    })),
  ] as SelectOption[]);

  function getOrgName(orgId: string): string {
    const org = organizations.value.find((o) => o.id === orgId);
    if (org) return org.name;
    const key = apiKeys.value.find((k) => k.organizationId === orgId);
    const code = key?.metadata?.organization_code as string | undefined;
    return code ? code : t("settings.apiKeys.table.unknown");
  }

  function getWorkspaceName(wsId: string | undefined): string {
    if (!wsId) return "—";
    const ws = workspaces.value.find((w) => w.id === wsId);
    return ws ? ws.name : t("settings.apiKeys.table.unknown");
  }

  // ==================== FETCH ====================

  async function fetchApiKeys() {
    loading.value = true;
    try {
      const query: ListApiKeysQuery = {
        page: page.value,
        pageSize: pageSize.value,
        search: searchQuery.value || undefined,
        // Status is multi-select but the backend query takes a tri-state boolean:
        // exactly one selection filters to it; none or both means no filter.
        isActive:
          filterActive.value.length === 1
            ? filterActive.value[0] === "true"
            : undefined,
        keyType: filterKeyType.value ?? undefined,
      };

      const [keysResult, orgsResult, wsResult, tenantsResult, regionsResult] =
        await Promise.allSettled([
          apiKeysApi.listApiKeys(query),
          organizationsApi.list({ limit: 100 }),
          workspacesApi.list({ limit: 500 }),
          tenantsApi.list({ limit: 500 }),
          regionsApi.list({ limit: 100 }),
        ]);

      if (keysResult.status === "rejected") throw keysResult.reason;

      apiKeys.value = keysResult.value.data;
      total.value = keysResult.value.total;
      organizations.value =
        orgsResult.status === "fulfilled"
          ? orgsResult.value.data || []
          : organizations.value;
      workspaces.value =
        wsResult.status === "fulfilled"
          ? wsResult.value.data || []
          : workspaces.value;
      tenants.value =
        tenantsResult.status === "fulfilled"
          ? tenantsResult.value.data || []
          : tenants.value;
      regions.value =
        regionsResult.status === "fulfilled"
          ? regionsResult.value.data || []
          : regions.value;
    } catch (error) {
      message.error(t("settings.apiKeys.messages.fetchFailed"));
      console.error(error);
    } finally {
      loading.value = false;
    }
  }

  function handlePageChange(newPage: number) {
    page.value = newPage;
    fetchApiKeys();
  }

  function handlePageSizeChange(newSize: number) {
    pageSize.value = newSize;
    page.value = 1;
    fetchApiKeys();
  }

  function handleSearch() {
    page.value = 1;
    fetchApiKeys();
  }

  function handleResetFilters() {
    searchQuery.value = "";
    filterActive.value = [];
    filterKeyType.value = null;
    page.value = 1;
    fetchApiKeys();
  }

  // ==================== DETAIL PANEL ====================

  function openDetailPanel(key: ApiKey) {
    selectedDetailApiKey.value = key;
    showDetailPanel.value = true;
  }

  function handleDetailEdit(key: ApiKey) {
    showDetailPanel.value = false;
    openEditModal(key);
  }

  function handleDetailRotate(key: ApiKey) {
    showDetailPanel.value = false;
    handleRotate(key);
  }

  function handleDetailActivate(key: ApiKey) {
    handleActivate(key);
    setTimeout(() => {
      const updated = apiKeys.value.find((k) => k.id === key.id);
      if (updated) selectedDetailApiKey.value = updated;
    }, 500);
  }

  function handleDetailDeactivate(key: ApiKey) {
    handleDeactivate(key);
    setTimeout(() => {
      const updated = apiKeys.value.find((k) => k.id === key.id);
      if (updated) selectedDetailApiKey.value = updated;
    }, 500);
  }

  function handleDetailRevoke(key: ApiKey) {
    showDetailPanel.value = false;
    handleRevoke(key);
  }

  // ==================== MODAL OPENERS ====================

  function openCreateModal() {
    // Form reset is handled by the modal component watching showCreateModal
    createdKeys.value = null;
    showCreateModal.value = true;
  }

  function openEditModal(key: ApiKey) {
    editingKey.value = key;
    showEditModal.value = true;
  }

  function closeCredentialsModal() {
    showCredentialsModal.value = false;
    pendingCredentials.value = null;
  }

  // ==================== ROW ACTIONS ====================

  async function handleRotate(key: ApiKey) {
    dialog.warning({
      title: t("settings.apiKeys.dialogs.rotateTitle"),
      content: t("settings.apiKeys.dialogs.rotateContent", { name: key.name }),
      positiveText: t("settings.apiKeys.actions.rotate"),
      negativeText: t("common.cancel"),
      onPositiveClick: async () => {
        try {
          const result = await apiKeysApi.rotateApiKey(key.id);
          rotatedKeys.value = {
            apiKeyId: key.apiKeyId ?? key.keyPrefix,
            rawApiKeySecret: result.rawApiKeySecret,
            rawEncryptKey: result.rawEncryptKey,
          };
          showRotatedKeyModal.value = true;
          message.success(t("settings.apiKeys.messages.rotated"));
          fetchApiKeys();
        } catch (error) {
          message.error(t("settings.apiKeys.messages.rotateFailed"));
          console.error(error);
        }
      },
    });
  }

  async function handleActivate(key: ApiKey) {
    try {
      await apiKeysApi.activateApiKey(key.id);
      message.success(t("settings.apiKeys.messages.activated"));
      fetchApiKeys();
    } catch (error) {
      message.error(t("settings.apiKeys.messages.activateFailed"));
      console.error(error);
    }
  }

  async function handleDeactivate(key: ApiKey) {
    try {
      await apiKeysApi.deactivateApiKey(key.id);
      message.success(t("settings.apiKeys.messages.deactivated"));
      fetchApiKeys();
    } catch (error) {
      message.error(t("settings.apiKeys.messages.deactivateFailed"));
      console.error(error);
    }
  }

  async function handleRevoke(key: ApiKey) {
    try {
      await apiKeysApi.revokeApiKey(key.id);
      message.success(t("settings.apiKeys.messages.revoked"));
      fetchApiKeys();
    } catch (error) {
      message.error(t("settings.apiKeys.messages.revokeFailed"));
      console.error(error);
    }
  }

  async function handleDelete(key: ApiKey) {
    try {
      await apiKeysApi.deleteApiKey(key.id);
      message.success(t("settings.apiKeys.messages.deleted"));
      fetchApiKeys();
    } catch (error) {
      message.error(t("settings.apiKeys.messages.deleteFailed"));
      console.error(error);
    }
  }

  // Action confirmation wrappers (used by data table)
  function confirmRevoke(row: ApiKey) {
    dialog.warning({
      title: t("settings.apiKeys.dialogs.revokeTitle"),
      content: t("settings.apiKeys.dialogs.revokeContent", { name: row.name }),
      positiveText: t("settings.apiKeys.actions.revoke"),
      negativeText: t("common.cancel"),
      onPositiveClick: () => handleRevoke(row),
    });
  }

  function confirmDelete(row: ApiKey) {
    dialog.error({
      title: t("settings.apiKeys.dialogs.deleteTitle"),
      content: t("settings.apiKeys.dialogs.deleteContent", { name: row.name }),
      positiveText: t("settings.apiKeys.actions.delete"),
      negativeText: t("common.cancel"),
      onPositiveClick: () => handleDelete(row),
    });
  }

  // ==================== EXPORT ====================

  function exportCSV() {
    const data = apiKeys.value.map((k) => ({
      name: k.name,
      keyHint: formatApiKeyDisplay(k),
      keyType: API_KEY_TYPES[k.keyType]?.label,
      status: API_KEY_STATUS[getApiKeyStatus(k)]?.label,
      organization: getOrgName(k.organizationId),
      workspace: getWorkspaceName(k.workspaceId),
      rateLimit: `${k.rateLimit}/min`,
      usageCount: k.usageCount,
      lastUsedAt: k.lastUsedAt
        ? formatDateTime(k.lastUsedAt)
        : t("settings.apiKeys.table.never"),
      createdAt: formatDateTime(k.createdAt),
    }));

    const columns = [
      { key: "name", title: t("settings.apiKeys.table.name") },
      { key: "keyHint", title: t("settings.apiKeys.table.keyHint") },
      { key: "keyType", title: t("settings.apiKeys.table.type") },
      { key: "status", title: t("settings.apiKeys.table.status") },
      { key: "organization", title: t("settings.apiKeys.table.organization") },
      { key: "workspace", title: t("settings.apiKeys.table.workspace") },
      { key: "rateLimit", title: t("settings.apiKeys.table.rateLimit") },
      { key: "usageCount", title: t("settings.apiKeys.table.usageCount") },
      { key: "lastUsedAt", title: t("settings.apiKeys.table.lastUsed") },
      { key: "createdAt", title: t("settings.apiKeys.table.created") },
    ];

    exportToCSV(data, getExportFilename("api-keys"), columns);
    message.success(t("settings.apiKeys.messages.exportedCsv"));
  }

  function exportJSON() {
    const data = apiKeys.value.map((k) => ({
      id: k.id,
      name: k.name,
      keyHint: formatApiKeyDisplay(k),
      keyType: k.keyType,
      status: getApiKeyStatus(k),
      organizationId: k.organizationId,
      workspaceId: k.workspaceId,
      permissions: k.permissions,
      scopes: k.scopes,
      rateLimit: k.rateLimit,
      usageCount: k.usageCount,
      lastUsedAt: k.lastUsedAt,
      createdAt: k.createdAt,
      isActive: k.isActive,
    }));

    exportToJSON(data, getExportFilename("api-keys"));
    message.success(t("settings.apiKeys.messages.exportedJson"));
  }

  return {
    // State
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
    showDetailPanel,
    selectedDetailApiKey,
    showCreateModal,
    showEditModal,
    showRotatedKeyModal,
    showCredentialsModal,
    editingKey,
    createdKeys,
    rotatedKeys,
    credentialsModalMode,
    pendingCredentials,
    // Stats
    totalKeysCount,
    activeKeysCount,
    expiredKeysCount,
    revokedKeysCount,
    statCards,
    // Helpers
    getOrgName,
    getWorkspaceName,
    getOrgColor,
    getStatusTagType,
    // Fetch / pagination
    fetchApiKeys,
    handlePageChange,
    handlePageSizeChange,
    handleSearch,
    handleResetFilters,
    // Detail panel
    openDetailPanel,
    handleDetailEdit,
    handleDetailRotate,
    handleDetailActivate,
    handleDetailDeactivate,
    handleDetailRevoke,
    // Modals
    openCreateModal,
    openEditModal,
    closeCredentialsModal,
    // Actions
    handleRotate,
    handleActivate,
    handleDeactivate,
    handleRevoke,
    handleDelete,
    confirmRevoke,
    confirmDelete,
    // Export
    exportCSV,
    exportJSON,
  };
}

// ==================== SHARED TEMPLATE TYPES ====================

export type ApiKeyAction =
  | "detail"
  | "edit"
  | "rotate"
  | "activate"
  | "deactivate"
  | "revoke"
  | "delete";
