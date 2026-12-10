import type { RouteRecordRaw } from "vue-router";

export const iamRoutes: RouteRecordRaw[] = [
  {
    path: "platform/iam",
    name: "IAM",
    redirect: "/platform/iam/overview",
    meta: { title: "IAM", icon: "carbon:security" },
  },
  {
    path: "platform/iam/overview",
    name: "IAMOverview",
    component: () => import("@/views/iam/overview/index.vue"),
    meta: {
      title: "IAM Overview",
      icon: "carbon:dashboard",
      requiredPermissions: ["users:read", "roles:read", "permissions:read"],
    },
  },
  {
    path: "platform/iam/users",
    name: "IAMUsers",
    component: () => import("@/views/iam/users/index.vue"),
    meta: {
      title: "Users",
      icon: "carbon:user-multiple",
      requiredPermissions: ["users:read"],
    },
  },
  {
    path: "platform/iam/users/:id",
    name: "IAMUserDetail",
    component: () => import("@/views/iam/users/detail.vue"),
    meta: {
      title: "User Detail",
      hidden: true,
      requiredPermissions: ["users:read"],
    },
  },
  {
    path: "platform/iam/roles",
    name: "IAMRoles",
    component: () => import("@/views/iam/roles/index.vue"),
    meta: {
      title: "Roles",
      icon: "carbon:user-role",
      requiredPermissions: ["roles:read"],
    },
  },
  {
    path: "platform/iam/permissions",
    name: "IAMPermissions",
    component: () => import("@/views/iam/permissions/index.vue"),
    meta: {
      title: "Permissions",
      icon: "carbon:password",
      requiredPermissions: ["permissions:read"],
    },
  },
  {
    path: "platform/iam/matrix",
    name: "IAMMatrix",
    component: () => import("@/views/iam/matrix/index.vue"),
    meta: {
      title: "Permission Matrix",
      icon: "carbon:grid",
      requiredPermissions: ["roles:read", "permissions:read"],
    },
  },
  {
    path: "platform/iam/assignments",
    name: "IAMAssignments",
    component: () => import("@/views/iam/assignments/index.vue"),
    meta: {
      title: "User Assignments",
      icon: "carbon:user-access",
      requiredPermissions: ["users:read", "roles:read"],
    },
  },
];
