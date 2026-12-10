import type { RouteRecordRaw } from "vue-router";

export const accountRoutes: RouteRecordRaw[] = [
  {
    path: "platform/account",
    name: "Account",
    redirect: "/platform/account/profile",
    meta: { title: "Account", icon: "carbon:user-profile" },
  },
  {
    path: "platform/account/profile",
    name: "AccountProfile",
    component: () => import("@/views/account/profile.vue"),
    meta: { title: "My Profile", icon: "carbon:user-avatar" },
  },
  {
    path: "platform/account/preferences",
    name: "AccountPreferences",
    component: () => import("@/views/account/preferences.vue"),
    meta: { title: "Preferences", icon: "carbon:settings" },
  },
  {
    path: "platform/account/security",
    name: "AccountSecurity",
    component: () => import("@/views/account/security.vue"),
    meta: { title: "Security", icon: "carbon:security" },
  },
  {
    path: "platform/account/notifications",
    name: "AccountNotifications",
    component: () => import("@/views/account/notifications.vue"),
    meta: { title: "Notifications", icon: "carbon:notification" },
  },
  {
    path: "platform/account/sessions",
    name: "AccountSessions",
    component: () => import("@/views/account/sessions.vue"),
    meta: { title: "Active Sessions", icon: "carbon:devices" },
  },
  {
    path: "platform/account/devices",
    name: "AccountDevices",
    component: () => import("@/views/auth/device-management.vue"),
    meta: { title: "Device Management", icon: "mdi:devices" },
  },
  {
    path: "platform/account/active-sessions",
    name: "AccountActiveSessions",
    component: () => import("@/views/auth/session-management.vue"),
    meta: { title: "Active Sessions", icon: "mdi:monitor-multiple" },
  },
  {
    path: "platform/account/organization",
    name: "AccountOrganization",
    component: () => import("@/views/auth/organization-management.vue"),
    meta: { title: "Organization", icon: "carbon:enterprise" },
  },
];
