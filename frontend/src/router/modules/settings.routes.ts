import type { RouteRecordRaw } from "vue-router";

export const settingsRoutes: RouteRecordRaw[] = [
  {
    path: "platform/settings",
    name: "Settings",
    component: () => import("@/views/settings/index.vue"),
    meta: { title: "Setup", icon: "i-carbon-settings" },
  },
  {
    path: "platform/settings/notification-channels",
    name: "NotificationChannels",
    component: () => import("@/views/settings/notification-channels/index.vue"),
    meta: {
      title: "Notification Channels",
      icon: "carbon:notification",
      requiredPermissions: ["notifications:read"],
    },
  },
  {
    path: "platform/settings/notifications",
    name: "Notifications",
    component: () => import("@/views/settings/notifications/index.vue"),
    meta: {
      title: "Notification Settings",
      icon: "carbon:notification-new",
      requiredPermissions: ["notifications:read"],
    },
  },
];
