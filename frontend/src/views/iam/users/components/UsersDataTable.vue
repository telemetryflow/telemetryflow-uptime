<script setup lang="ts">
/**
 * Users data table — built on the global `TfoDataTable` (Agent Monitoring
 * pattern): section header with count badge + search + CSV/JSON export, and a
 * pinned action column built by `createActionColumn` (⋮ overflow menu — there
 * are more than two row actions).
 *
 * Owns the column definitions (render functions) and emits a single typed
 * `row-action` event for every action pick — the parent decides whether to
 * navigate, open a modal, or run a CRUD handler. Server-side pagination is
 * forwarded via `page-change` / `page-size-change`.
 */
import { h, computed } from "vue";
import { useI18n } from "vue-i18n";
import { NTag } from "naive-ui";
import type { DataTableColumns } from "naive-ui";
import TfoIcon from "@/platform/components/icons/TfoIcon.vue";
import { TfoDataTable, timeCell, createActionColumn } from "@/platform";
import type { User, Organization, Tenant } from "@/types";

const { t } = useI18n();

const props = defineProps<{
  users: User[];
  loading: boolean;
  organizations: Organization[];
  tenants: Tenant[];
  total: number;
  page: number;
  pageSize: number;
  activeCount: number;
}>();

const emit = defineEmits<{
  "row-action": [
    key:
      | "detail"
      | "edit"
      | "resetPassword"
      | "permission"
      | "toggleActive"
      | "sendVerification"
      | "delete",
    user: User,
  ];
  "page-change": [page: number];
  "page-size-change": [size: number];
}>();

// ==================== ROW ACTIONS ====================

function handleRowAction(key: string, user: User) {
  emit(
    "row-action",
    key as
      | "detail"
      | "edit"
      | "resetPassword"
      | "permission"
      | "toggleActive"
      | "sendVerification"
      | "delete",
    user,
  );
}

// ==================== HELPERS ====================

function getAvatarColor(name: string): string {
  const colors = [
    "#6366f1",
    "#8b5cf6",
    "#ec4899",
    "#f97316",
    "#10b981",
    "#0ea5e9",
    "#f59e0b",
  ];
  const idx = name.charCodeAt(0) % colors.length;
  return colors[idx];
}

// ==================== COLUMNS ====================

const columns = computed<DataTableColumns<User>>(() => [
  {
    title: t("iam.users.table.user"),
    subtitle: t("iam.users.columns.user"),
    key: "user",
    minWidth: 220,
    render: (row) =>
      h("div", { class: "flex items-center gap-3" }, [
        h(
          "div",
          {
            class:
              "w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-semibold flex-shrink-0",
            style: { background: getAvatarColor(row.firstName) },
          },
          row.firstName.charAt(0).toUpperCase() +
            row.lastName.charAt(0).toUpperCase(),
        ),
        h("div", {}, [
          h(
            "div",
            { class: "font-medium text-sm" },
            `${row.firstName} ${row.lastName}`,
          ),
          h("div", { class: "text-xs text-gray-400" }, row.email),
        ]),
      ]),
  },
  {
    title: t("iam.users.fields.status"),
    subtitle: t("iam.users.columns.status"),
    key: "status",
    width: 140,
    render: (row) =>
      h("div", { class: "flex flex-col gap-1" }, [
        h(
          NTag,
          { size: "small", type: row.isActive ? "success" : "default" },
          {
            default: () =>
              row.isActive
                ? t("iam.users.status.active")
                : t("iam.users.status.inactive"),
          },
        ),
        row.emailVerified
          ? h(
              NTag,
              { size: "small", type: "info" },
              { default: () => t("iam.users.status.verified") },
            )
          : h(
              NTag,
              { size: "small", type: "warning" },
              { default: () => t("iam.users.status.unverified") },
            ),
      ]),
  },
  {
    title: t("iam.users.fields.organization"),
    subtitle: t("iam.users.columns.organization"),
    key: "organizationId",
    width: 160,
    render: (row) => {
      const org = props.organizations.find((o) => o.id === row.organizationId);
      if (!org) return h("span", { class: "text-gray-400 text-xs" }, "—");
      const orgIdx = props.organizations.indexOf(org);
      const orgColors: Array<
        "info" | "success" | "warning" | "error" | "primary"
      > = ["info", "success", "warning", "error", "primary"];
      return h(
        NTag,
        {
          size: "small",
          bordered: false,
          type: orgColors[orgIdx % orgColors.length],
        },
        {
          default: () => org.name,
          icon: () =>
            h(TfoIcon, { icon: "enterprise", style: "font-size: 12px" }),
        },
      );
    },
  },
  {
    title: t("iam.users.fields.tenant"),
    subtitle: t("iam.users.columns.tenant"),
    key: "tenantId",
    width: 160,
    render: (row) => {
      const tenant = props.tenants.find((t) => t.id === row.tenantId);
      if (!tenant) return h("span", { class: "text-gray-400 text-xs" }, "—");
      const tenantIdx = props.tenants.indexOf(tenant);
      const tenantColors: Array<
        "info" | "success" | "warning" | "error" | "primary"
      > = ["success", "warning", "info", "primary", "error"];
      return h(
        NTag,
        {
          size: "small",
          bordered: false,
          type: tenantColors[tenantIdx % tenantColors.length],
        },
        {
          default: () => tenant.name,
          icon: () => h(TfoIcon, { icon: "group", style: "font-size: 12px" }),
        },
      );
    },
  },
  {
    title: t("iam.users.table.created"),
    subtitle: t("iam.users.columns.created"),
    key: "createdAt",
    width: 180,
    render: (row) => timeCell(row.createdAt),
  },
  // IAM8: use the standard `createActionColumn` builder so the row actions
  // collapse into the ⋮ overflow dropdown (>2 actions) instead of rendering as
  // a row of inline icons. The builder forces `fixed: "right"` + `align:
  // "center"` automatically.
  createActionColumn<User>(
    [
      { key: "detail", icon: "magnify", label: t("iam.users.actions.viewDetails") },
      { key: "edit", icon: "edit", label: t("iam.users.actions.editProfile") },
      { key: "resetPassword", icon: "locked", label: t("iam.users.actions.resetPassword") },
      { key: "permission", icon: "license", label: t("iam.users.actions.permission") },
      { key: "toggleActive", icon: "user-follow", label: t("iam.users.actions.activate") },
      { key: "delete", icon: "trash-can", label: t("iam.users.actions.deleteUser"), danger: true },
    ],
    (key, row) => handleRowAction(key, row),
    { title: t("iam.users.table.actions") },
  ),
]);

function onUpdatePage(p: number) {
  emit("page-change", p);
}
function onUpdatePageSize(size: number) {
  emit("page-size-change", size);
}
</script>

<template>
  <TfoDataTable
    :title="t('iam.users.table.title')"
    icon="user-multiple"
    :columns="columns"
    :data="users"
    :loading="loading"
    :row-key="(row: User) => row.id"
    remote
    :item-count="total"
    :page="page"
    :page-size="pageSize"
    show-count
    :count-label="t('iam.users.table.countLabel')"
    searchable
    :search-placeholder="t('iam.users.filters.searchPlaceholder')"
    exportable
    export-filename="iam-users"
    :scroll-x="940"
    @update:page="onUpdatePage"
    @update:page-size="onUpdatePageSize"
  >
    <template #actions>
      <n-tag
        v-if="activeCount > 0"
        :bordered="false"
        size="small"
        type="success"
      >
        {{ t("iam.users.table.activeCount", { n: activeCount }) }}
      </n-tag>
    </template>
  </TfoDataTable>
</template>
