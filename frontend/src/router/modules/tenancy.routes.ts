import type { RouteRecordRaw } from "vue-router";

export const tenancyRoutes: RouteRecordRaw[] = [
  {
    path: "platform/tenancy",
    name: "Tenancy",
    redirect: "/platform/tenancy/regions",
    meta: { title: "Multi-Tenancy", icon: "carbon:network-4" },
  },
  {
    path: "platform/tenancy/regions",
    name: "TenancyRegions",
    component: () => import("@/views/tenancy/regions/index.vue"),
    meta: {
      title: "Regions",
      icon: "carbon:location",
      requiredPermissions: ["regions:read"],
    },
  },
  {
    path: "platform/tenancy/organizations",
    name: "TenancyOrganizations",
    component: () => import("@/views/tenancy/organizations/index.vue"),
    meta: {
      title: "Organizations",
      icon: "carbon:enterprise",
      requiredPermissions: ["organizations:read"],
    },
  },
  {
    path: "platform/tenancy/workspaces",
    name: "TenancyWorkspaces",
    component: () => import("@/views/tenancy/workspaces/index.vue"),
    meta: {
      title: "Workspaces",
      icon: "carbon:workspace",
      requiredPermissions: ["workspaces:read"],
    },
  },
  {
    path: "platform/tenancy/tenants",
    name: "TenancyTenants",
    component: () => import("@/views/tenancy/tenants/index.vue"),
    meta: {
      title: "Tenants",
      icon: "carbon:group",
      requiredPermissions: ["tenants:read"],
    },
  },
];
