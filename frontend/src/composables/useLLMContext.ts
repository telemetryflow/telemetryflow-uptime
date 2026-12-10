/**
 * LLM Context Composable
 * TASK-11: Auto-detects context type from current route.
 *
 * The context catalog (ContextType union, route map, labels/icons, picker
 * search, taggable list) now lives in the modular registry at
 * `@/constants/ai-contexts`. This file keeps the route-detection composable and
 * re-exports the registry helpers so existing import paths keep working.
 */

import { watch, onMounted, onUnmounted } from "vue";
import { useRoute } from "vue-router";
import { useLLMStore } from "@/store";
import type { ContextType } from "@/types/llm";
import { resolveContextFromPath } from "@/constants/ai-contexts";

// Re-export the registry-backed context helpers (unchanged public API).
export {
  ROUTE_CONTEXT_MAP,
  resolveContextFromPath,
  getTaggableContexts,
  getContextLabel,
  getContextIcon,
} from "@/constants/ai-contexts";
export type { TaggableContext } from "@/constants/ai-contexts";

/**
 * Extract context type from route path (defaults to "dashboard").
 */
function getContextFromPath(path: string): ContextType {
  return resolveContextFromPath(path) ?? "dashboard";
}

/**
 * Extract context ID from route params
 */
function getContextIdFromRoute(
  route: ReturnType<typeof useRoute>,
): string | undefined {
  // Try common param names
  const paramNames = ["id", "traceId", "name", "clusterId"];

  for (const name of paramNames) {
    const value = route.params[name];
    if (value) {
      return Array.isArray(value) ? value[0] : value;
    }
  }

  return undefined;
}

/**
 * Composable for LLM context auto-detection
 */
export function useLLMContext() {
  const route = useRoute();
  const llmStore = useLLMStore();

  /**
   * Update context based on current route
   */
  function updateContextFromRoute() {
    const contextType = getContextFromPath(route.path);
    const contextId = getContextIdFromRoute(route);

    llmStore.setContext(contextType, contextId);
  }

  // Watch for route changes
  const stopWatch = watch(
    () => route.fullPath,
    () => {
      updateContextFromRoute();
    },
    { immediate: false },
  );

  // Set initial context on mount
  onMounted(() => {
    updateContextFromRoute();
  });

  // Cleanup on unmount
  onUnmounted(() => {
    stopWatch();
  });

  return {
    updateContextFromRoute,
  };
}
