import { onMounted, ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import {
  getDeviceRules,
  listFirewallDevices,
  type FwmRule,
  type FwmDevice,
} from '@/api/firewall-monitoring';

/**
 * Owns the Rule Analytics page state: device selector, the selected device's
 * rules, and the flag roll-up stat counts.
 */
export function useFirewallRulesData() {
  const { t } = useI18n();

  const loading = ref(true);
  const devices = ref<FwmDevice[]>([]);
  const rules = ref<FwmRule[]>([]);
  const selectedDeviceId = ref<string | null>(null);
  const search = ref("");

  const deviceOptions = computed(() =>
    devices.value.map((d) => ({ label: `${d.name} (${d.vendor})`, value: d.id })),
  );

  // Client-side free-text search over the selected device's rules.
  const filteredRules = computed(() => {
    const q = search.value.trim().toLowerCase();
    if (!q) return rules.value;
    return rules.value.filter((r) =>
      JSON.stringify(r ?? "").toLowerCase().includes(q),
    );
  });

  const totalRules = computed(() => rules.value.length);
  const unusedCount = computed(() => rules.value.filter((r) => r.unused).length);
  const shadowedCount = computed(() => rules.value.filter((r) => r.shadowed).length);
  const permissiveCount = computed(() => rules.value.filter((r) => r.permissive).length);

  const statCards = computed(() => [
    {
      title: t('network.firewall.rules.stats.total'),
      value: totalRules.value,
      icon: 'carbon:rule',
      accent: 'primary' as const,
    },
    {
      title: t('network.firewall.rules.stats.unused'),
      value: unusedCount.value,
      icon: 'carbon:circle-dash',
      accent: 'warning' as const,
      valueColor: '#f59e0b',
    },
    {
      title: t('network.firewall.rules.stats.shadowed'),
      value: shadowedCount.value,
      icon: 'carbon:layers',
      accent: 'info' as const,
      valueColor: '#3b82f6',
    },
    {
      title: t('network.firewall.rules.stats.permissive'),
      value: permissiveCount.value,
      icon: 'carbon:unlocked',
      accent: 'error' as const,
      valueColor: '#ef4444',
    },
  ]);

  async function loadRules() {
    if (!selectedDeviceId.value) {
      rules.value = [];
      return;
    }
    loading.value = true;
    try {
      const res = await getDeviceRules(selectedDeviceId.value);
      rules.value = res.items;
    } catch {
      rules.value = [];
    } finally {
      loading.value = false;
    }
  }

  watch(selectedDeviceId, () => void loadRules());

  onMounted(async () => {
    loading.value = true;
    try {
      const res = await listFirewallDevices({ limit: 200 });
      devices.value = res.items;
      selectedDeviceId.value = res.items[0]?.id ?? null;
      if (!selectedDeviceId.value) loading.value = false;
    } catch {
      loading.value = false;
    }
  });

  return {
    t,
    loading,
    devices,
    rules,
    filteredRules,
    search,
    selectedDeviceId,
    deviceOptions,
    statCards,
    refresh: loadRules,
  };
}
