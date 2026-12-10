/**
 * Shared state for the IAM Users list view.
 *
 * Owns the data layer (users + supporting collections), the filter refs that
 * drive `fetchAll`, pagination, and the row-level CRUD handlers used by the
 * table. Modal-specific state lives in `UserFormModal.vue`; this composable
 * only owns what is shared across the page (stats cards, filters, table,
 * permissions modal).
 */
import { ref, computed, watch } from "vue";
import { useMessage, useDialog } from "naive-ui";
import type { SelectOption } from "naive-ui";
import { usersApi } from "@/api/users";
import { organizationsApi } from "@/api/organizations";
import { workspacesApi } from "@/api/workspaces";
import { tenantsApi } from "@/api/tenants";
import { rolesApi } from "@/api/roles";
import { permissionsApi } from "@/api/permissions";
import type {
  User,
  Role,
  Permission,
  Organization,
  Workspace,
  Tenant,
} from "@/types";
import type { UsersListParams } from "@/api/users";

export function useUsersState() {
  const message = useMessage();
  const dialog = useDialog();

  // ==================== DATA REFS ====================

  const users = ref<User[]>([]);
  const allUsersForStats = ref<User[]>([]);
  const organizations = ref<Organization[]>([]);
  const workspaces = ref<Workspace[]>([]);
  const tenants = ref<Tenant[]>([]);
  const roles = ref<Role[]>([]);

  const loading = ref(false);
  const total = ref(0);
  const page = ref(1);
  const pageSize = ref(10);
  const totalPages = ref(1);

  // ==================== FILTERS ====================

  const searchQuery = ref("");
  const filterOrgId = ref<string | null>(null);
  const filterWorkspaceId = ref<string | null>(null);
  const filterTenantId = ref<string | null>(null);
  const filterStatus = ref<string | null>(null);

  const statusOptions: SelectOption[] = [
    { label: "All Status", value: "all" },
    { label: "Active", value: "true" },
    { label: "Inactive", value: "false" },
  ];

  const orgOptions = computed<SelectOption[]>(() => [
    { label: "All Organizations", value: "all" },
    ...organizations.value.map((o) => ({ label: o.name, value: o.id })),
  ]);

  const workspaceFilterOptions = computed<SelectOption[]>(() => {
    const ws =
      filterOrgId.value && filterOrgId.value !== "all"
        ? workspaces.value.filter((w) => w.organizationId === filterOrgId.value)
        : workspaces.value;
    return [
      { label: "All Workspaces", value: "all" },
      ...ws.map((w) => ({ label: w.name, value: w.id })),
    ];
  });

  const tenantFilterOptions = computed<SelectOption[]>(() => {
    const ts =
      filterWorkspaceId.value && filterWorkspaceId.value !== "all"
        ? tenants.value.filter((t) => t.workspaceId === filterWorkspaceId.value)
        : tenants.value;
    return [
      { label: "All Tenants", value: "all" },
      ...ts.map((t) => ({ label: t.name, value: t.id })),
    ];
  });

  // ==================== STATISTICS ====================

  const activeCount = computed(
    () => allUsersForStats.value.filter((u) => u.isActive).length,
  );
  const verifiedCount = computed(
    () => allUsersForStats.value.filter((u) => u.emailVerified).length,
  );
  const unverifiedCount = computed(
    () => allUsersForStats.value.filter((u) => !u.emailVerified).length,
  );

  // ==================== PERMISSIONS MODAL STATE ====================

  const showPermissionsModal = ref(false);
  const permissionsModalRole = ref<Role | null>(null);
  const permissionsModalRolePerms = ref<Permission[]>([]);
  const allPermissions = ref<Permission[]>([]);
  const isLoadingPermissions = ref(false);
  const permissionsModalRoleUsers = ref(0);

  async function openPermissionsModal(user: User) {
    isLoadingPermissions.value = true;
    showPermissionsModal.value = true;

    try {
      const [rolesData, allPermsData] = await Promise.all([
        usersApi.getRoles(user.id).catch(() => ({ data: [] as Role[] })),
        permissionsApi.list({ limit: 200 }),
      ]);

      const userRolesList = rolesData.data || [];
      allPermissions.value = allPermsData.data || [];

      if (userRolesList.length > 0) {
        const role = userRolesList[0];
        permissionsModalRole.value = role;
        permissionsModalRoleUsers.value = allUsersForStats.value.length;

        // Fetch this role's actual permissions via /roles/:id/permissions
        try {
          const rolePermsData = await rolesApi.getPermissions(role.id);
          permissionsModalRolePerms.value = rolePermsData.data || [];
        } catch {
          // Fallback: try role.permissions if embedded
          permissionsModalRolePerms.value = (role as any).permissions ?? [];
        }
      } else {
        permissionsModalRole.value = null;
        permissionsModalRolePerms.value = [];
        permissionsModalRoleUsers.value = 0;
      }
    } catch (error) {
      console.error("Failed to load permissions:", error);
    } finally {
      isLoadingPermissions.value = false;
    }
  }

  // ==================== FETCH ====================

  async function fetchAll() {
    loading.value = true;
    try {
      const params: UsersListParams = {
        page: page.value,
        limit: pageSize.value,
        search: searchQuery.value || undefined,
        organizationId:
          filterOrgId.value && filterOrgId.value !== "all"
            ? filterOrgId.value
            : undefined,
        workspaceId:
          filterWorkspaceId.value && filterWorkspaceId.value !== "all"
            ? filterWorkspaceId.value
            : undefined,
        tenantId:
          filterTenantId.value && filterTenantId.value !== "all"
            ? filterTenantId.value
            : undefined,
        isActive:
          filterStatus.value === "true"
            ? true
            : filterStatus.value === "false"
              ? false
              : undefined,
      };
      const [
        usersResult,
        allUsersResult,
        orgsResult,
        wsResult,
        tenantsResult,
        rolesResult,
      ] = await Promise.allSettled([
        usersApi.list(params),
        usersApi.list({ limit: 10000 }),
        organizationsApi.list({ limit: 200 }),
        workspacesApi.list({ limit: 200 }),
        tenantsApi.list({ limit: 200 }),
        rolesApi.list(),
      ]);

      if (usersResult.status === "fulfilled") {
        users.value = usersResult.value.data;
        total.value = usersResult.value.total;
        totalPages.value = usersResult.value.totalPages;
      }
      if (allUsersResult.status === "fulfilled") {
        allUsersForStats.value = allUsersResult.value.data;
      }
      if (orgsResult.status === "fulfilled")
        organizations.value = orgsResult.value.data;
      if (wsResult.status === "fulfilled") workspaces.value = wsResult.value.data;
      if (tenantsResult.status === "fulfilled")
        tenants.value = tenantsResult.value.data;
      if (rolesResult.status === "fulfilled")
        roles.value = (rolesResult.value as { data: Role[] }).data;
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : "Failed to load users");
    } finally {
      loading.value = false;
    }
  }

  // ==================== WATCHERS ====================

  watch(searchQuery, () => {
    page.value = 1;
    fetchAll();
  });
  watch([filterOrgId, filterWorkspaceId, filterTenantId, filterStatus], () => {
    page.value = 1;
    fetchAll();
  });

  // Reset dependent filters when parent changes
  watch(filterOrgId, () => {
    filterWorkspaceId.value = null;
    filterTenantId.value = null;
  });
  watch(filterWorkspaceId, () => {
    filterTenantId.value = null;
  });

  // ==================== PAGINATION HANDLERS ====================

  function handlePageChange(p: number) {
    page.value = p;
    fetchAll();
  }

  function handlePageSizeChange(size: number) {
    pageSize.value = size;
    page.value = 1;
    fetchAll();
  }

  // ==================== ROW-LEVEL CRUD ====================

  async function toggleActive(user: User) {
    try {
      if (user.isActive) {
        await usersApi.deactivate(user.id);
        message.success(`User ${user.email} deactivated.`);
      } else {
        await usersApi.activate(user.id);
        message.success(`User ${user.email} activated.`);
      }
      fetchAll();
    } catch (e: unknown) {
      message.error(e instanceof Error ? e.message : "Failed to update status");
    }
  }

  async function confirmDelete(user: User) {
    dialog.warning({
      title: "Delete User",
      content: `Are you sure you want to delete ${user.firstName} ${user.lastName} (${user.email})? This action cannot be undone.`,
      positiveText: "Delete",
      negativeText: "Cancel",
      onPositiveClick: async () => {
        try {
          await usersApi.delete(user.id);
          message.success("User deleted.");
          fetchAll();
        } catch (e: unknown) {
          message.error(
            e instanceof Error ? e.message : "Failed to delete user",
          );
        }
      },
    });
  }

  async function sendVerificationEmail(user: User) {
    try {
      await usersApi.sendVerificationEmail(user.id);
      message.success(`Verification email sent to ${user.email}`);
    } catch (e: unknown) {
      message.error(
        e instanceof Error ? e.message : "Failed to send verification email",
      );
    }
  }

  return {
    // data
    users,
    allUsersForStats,
    organizations,
    workspaces,
    tenants,
    roles,
    loading,
    total,
    page,
    pageSize,
    totalPages,
    // filters
    searchQuery,
    filterOrgId,
    filterWorkspaceId,
    filterTenantId,
    filterStatus,
    statusOptions,
    orgOptions,
    workspaceFilterOptions,
    tenantFilterOptions,
    // stats
    activeCount,
    verifiedCount,
    unverifiedCount,
    // permissions modal
    showPermissionsModal,
    permissionsModalRole,
    permissionsModalRolePerms,
    allPermissions,
    isLoadingPermissions,
    permissionsModalRoleUsers,
    openPermissionsModal,
    // actions
    fetchAll,
    handlePageChange,
    handlePageSizeChange,
    toggleActive,
    confirmDelete,
    sendVerificationEmail,
  };
}
