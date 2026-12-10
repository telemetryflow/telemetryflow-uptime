/**
 * Vue Router setup for TelemetryFlow-Viz
 */

import { createRouter, createWebHistory } from 'vue-router';
import { routes } from './routes';
import { config } from '@/config';
import { useAuthStore } from '@/store';
import { useEntitlementStore } from '@/store/entitlement';

const router = createRouter({
  history: createWebHistory(config.baseUrl),
  routes,
  scrollBehavior(to, _from, _savedPosition) {
    // Scroll is managed by DefaultLayout.vue which scrolls the .content element.
    // Only handle hash links (anchor navigation within a page).
    if (to.hash) {
      return { el: to.hash, behavior: 'smooth' };
    }
    return false;
  },
});

// Handle stale chunk errors after deployment (dynamic import 404s)
router.onError((error, to) => {
  const isChunkError =
    error.message.includes('Failed to fetch dynamically imported module') ||
    error.message.includes('Loading chunk') ||
    error.message.includes('Loading CSS chunk');
  if (isChunkError && to?.fullPath) {
    window.location.href = to.fullPath;
  }
});

// Navigation guards
router.beforeEach(async (to, _from, next) => {
  // Update document title
  const title = to.meta.title as string;
  document.title = title ? `${title} | ${config.appTitle}` : config.appTitle;

  // Auth guard
  const authStore = useAuthStore();

  // Initialize auth from storage on first navigation
  if (!authStore.isInitialized) {
    // Race against a 5s timeout so a slow/down backend doesn't block all navigation
    await Promise.race([
      authStore.initializeFromStorage(),
      new Promise<void>((resolve) => setTimeout(resolve, 5000)),
    ]);
  }

  // Check if route requires auth (default: true)
  const requiresAuth = to.matched.some((record) => record.meta.requiresAuth !== false);

  if (requiresAuth && !authStore.isAuthenticated) {
    // Redirect to login with the original destination
    return next({ name: 'Login', query: { redirect: to.fullPath } });
  }

  // Already logged in, redirect away from login
  if (to.name === 'Login' && authStore.isAuthenticated) {
    return next({ name: 'Home' });
  }

  // Check permissions if route requires them
  const requiredPermissions = to.meta.requiredPermissions as string[] | undefined;
  if (requiredPermissions && requiredPermissions.length > 0) {
    const hasPermission = authStore.hasAnyPermission(requiredPermissions);
    if (!hasPermission) {
      return next({ name: 'Forbidden' });
    }
  }

  // Check subscription entitlement if the route requires a paid feature (e.g. IRM).
  // Client-side gate only — the backend FeatureGuard remains the source of truth.
  const requiresEntitlement = to.matched
    .map((record) => record.meta.requiresEntitlement as string | undefined)
    .find((code): code is string => !!code);
  if (requiresEntitlement) {
    const entitlementStore = useEntitlementStore();
    if (!entitlementStore.isLoaded) {
      await entitlementStore.load();
    }
    if (!entitlementStore.hasFeature(requiresEntitlement)) {
      return next({ name: 'Forbidden' });
    }
  }

  next();
});

router.afterEach((_to, _from) => {
  // Could add analytics or progress bar completion here
});

export default router;
