import { storeToRefs } from "pinia";
import { useEntitlementStore } from "@/store/entitlement";

/**
 * Thin composable over the entitlement store. Use in components to gate paid
 * UI (e.g. `v-if="hasFeature('incident_response')"`) or to ensure entitlements
 * are loaded before rendering a paid section.
 *
 *   const { hasFeature, load } = useEntitlement();
 *   await load();
 *   const canUseIrm = computed(() => hasFeature('incident_response'));
 */
export function useEntitlement() {
  const store = useEntitlementStore();
  const { isLoaded, loading, planType } = storeToRefs(store);
  return {
    isLoaded,
    loading,
    planType,
    load: store.load,
    hasFeature: store.hasFeature,
  };
}
