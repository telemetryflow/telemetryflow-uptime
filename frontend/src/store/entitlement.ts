import { defineStore } from "pinia";
import { ref, computed } from "vue";
import { subscriptionApi } from "@/api/subscription";

/**
 * Normalize a feature code so lookups are robust across the case/separator
 * differences between the backend catalog (`incident_response`) and the
 * frontend mock plans (`INCIDENT_RESPONSE`, `incident-response`).
 */
function normalize(code: string): string {
  return code.toLowerCase().replace(/[-\s]+/g, "_");
}

/**
 * Entitlement store — resolves the current organization's active plan and the
 * set of feature codes it grants, so paid modules (e.g. IRM) can be gated on
 * the client (router guard + nav filtering + in-page `v-if`).
 *
 * This is the frontend counterpart of the backend `FeatureGuard` /
 * `SubscriptionService.hasFeature`. The client check is a UX affordance only —
 * the backend guard remains the source of truth.
 */
export const useEntitlementStore = defineStore("entitlement", () => {
  const featureCodes = ref<Set<string>>(new Set());
  const planType = ref<string | null>(null);
  const loaded = ref(false);
  const loading = ref(false);

  async function load(force = false): Promise<void> {
    if (loading.value) return;
    if (loaded.value && !force) return;
    loading.value = true;
    try {
      const [plans, subscription] = await Promise.all([
        subscriptionApi.listPlans(),
        subscriptionApi.getSubscription(),
      ]);
      const defaultPlan = plans.find((p) => p.isDefault) ?? null;
      const activeType =
        subscription?.isActive && subscription.planType
          ? subscription.planType
          : (defaultPlan?.type ?? null);
      planType.value = activeType;
      const plan =
        plans.find((p) => p.type === activeType) ?? defaultPlan ?? null;
      featureCodes.value = new Set(
        (plan?.features ?? []).map((f) => normalize(f.code)),
      );
      loaded.value = true;
    } catch (e) {
      console.error("[entitlement] load failed:", e);
    } finally {
      loading.value = false;
    }
  }

  function hasFeature(code: string): boolean {
    return featureCodes.value.has(normalize(code));
  }

  function reset(): void {
    featureCodes.value = new Set();
    planType.value = null;
    loaded.value = false;
  }

  const isLoaded = computed(() => loaded.value);

  return { featureCodes, planType, loading, isLoaded, load, hasFeature, reset };
});
