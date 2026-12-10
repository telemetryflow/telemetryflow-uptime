import type { RouteRecordRaw } from "vue-router";

export const settingsRoutes: RouteRecordRaw[] = [
  {
    path: "platform/settings",
    name: "Settings",
    component: () => import("@/views/settings/index.vue"),
    meta: { title: "Setup", icon: "i-carbon-settings" },
  },
  {
    path: "platform/settings/api-keys",
    name: "ApiKeys",
    component: () => import("@/views/settings/api-keys/index.vue"),
    meta: {
      title: "API Keys",
      icon: "carbon:password",
      requiredPermissions: ["api-keys:read"],
    },
  },
  {
    path: "data-platform/retention",
    name: "RetentionPolicies",
    component: () => import("@/views/settings/retention/index.vue"),
    meta: {
      title: "Retention Policies",
      icon: "carbon:rule",
      requiredPermissions: ["retention:read"],
    },
  },
  {
    path: "platform/settings/subscription",
    name: "Subscription",
    component: () => import("@/views/settings/subscription/index.vue"),
    meta: {
      title: "Subscription",
      icon: "carbon:purchase",
      requiredPermissions: ["subscription:read"],
    },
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
      title: "Notifications",
      icon: "carbon:notification-new",
      requiredPermissions: ["notifications:read"],
    },
  },
  {
    path: "platform/settings/notification-deliveries",
    name: "NotificationDeliveries",
    component: () => import("@/views/settings/notification-deliveries/index.vue"),
    meta: {
      title: "Notification Deliveries",
      icon: "carbon:send-alt",
      requiredPermissions: ["notifications:read"],
    },
  },
  {
    path: "platform/settings/notification-templates",
    name: "NotificationTemplates",
    component: () => import("@/views/settings/notification-templates/index.vue"),
    meta: {
      title: "Notification Templates",
      icon: "carbon:template",
      requiredPermissions: ["notifications:read"],
    },
  },
  {
    path: "data-platform/pii-masking",
    name: "DataMasking",
    component: () => import("@/views/settings/data-masking/index.vue"),
    meta: {
      title: "PII Data Masking",
      icon: "carbon:locked",
      requiredPermissions: ["data-masking:read"],
    },
  },
];
