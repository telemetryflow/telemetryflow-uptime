import type { RouteRecordRaw } from "vue-router";

export const publicRoutes: RouteRecordRaw[] = [
  {
    // Secure, unguessable share link — resolves by public_token, not slug.
    // Declared before :slug so "/status/t/<token>" is not read as slug "t".
    path: "/status/t/:token",
    name: "PublicStatusPageByToken",
    component: () => import("@/views/monitoring/status-page/public.vue"),
    meta: {
      title: "Status Page",
      requiresAuth: false,
      layout: "blank",
    },
  },
  {
    path: "/status/:slug",
    name: "PublicStatusPage",
    component: () => import("@/views/monitoring/status-page/public.vue"),
    meta: {
      title: "Status Page",
      requiresAuth: false,
      layout: "blank",
    },
  },
];
