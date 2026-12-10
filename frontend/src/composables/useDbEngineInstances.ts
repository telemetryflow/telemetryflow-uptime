import { computed, ref, watch } from 'vue';
import { useDbInventoryStore } from '@/store/db-monitoring-inventory';

export function useDbEngineInstances(engineType: string | string[]) {
  const inventoryStore = useDbInventoryStore();

  const types = Array.isArray(engineType) ? engineType : [engineType];

  if (inventoryStore.instances.length === 0 && !inventoryStore.loadingInstances) {
    inventoryStore.loadInstances().catch(() => {});
  }

  const registeredInstances = computed(() => {
    return (inventoryStore.instances ?? []).filter(
      (inst: any) => types.includes(inst.type) || types.includes(inst.engineType),
    );
  });

  const hasInstances = computed(() => registeredInstances.value.length > 0);

  const loading = computed(() => inventoryStore.loadingInstances);

  return { hasInstances, registeredInstances, loading };
}
