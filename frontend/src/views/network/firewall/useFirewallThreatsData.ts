import { onMounted, onUnmounted, ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAppStore } from '@/store';
import {
  listFirewallThreats,
  listFirewallDevices,
  type FwmThreat,
  type FwmDevice,
} from '@/api/firewall-monitoring';
import { SEVERITY_ORDER } from './fwmFormat';

const THREAT_TYPES = [
  'vulnerability',
  'spyware',
  'virus',
  'command-and-control',
  'dos',
  'brute-force',
];

/**
 * Owns the Threat Feed page state: filters (severity / threat type / device /
 * src / dst IP), the threat list, device options, and the 30s refresh.
 */
export function useFirewallThreatsData() {
  const { t } = useI18n();
  const appStore = useAppStore();

  const loading = ref(true);
  const threats = ref<FwmThreat[]>([]);
  const devices = ref<FwmDevice[]>([]);

  const severityFilter = ref<string | null>(null);
  const threatTypeFilter = ref<string | null>(null);
  const deviceFilter = ref<string | null>(null);
  const srcIp = ref('');
  const dstIp = ref('');

  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void loadThreats(), appStore.refreshInterval);
    }
  }

  const severityOptions = computed(() =>
    SEVERITY_ORDER.map((s) => ({ label: t(`network.firewall.severity.${s}`), value: s })),
  );
  const threatTypeOptions = computed(() =>
    THREAT_TYPES.map((tp) => ({ label: tp, value: tp })),
  );
  const deviceOptions = computed(() =>
    devices.value.map((d) => ({ label: d.name, value: d.id })),
  );

  const criticalCount = computed(
    () => threats.value.filter((tr) => tr.severity === 'critical').length,
  );

  // ── 4 stat cards (mandatory row) — derived from the threat list ─────────────
  const statCards = computed(() => {
    const list = threats.value;
    return [
      {
        title: t('network.firewall.feed.stats.total'),
        value: list.length,
        icon: 'carbon:warning',
        accent: 'primary' as const,
      },
      {
        title: t('network.firewall.feed.stats.critical'),
        value: list.filter((tr) => tr.severity === 'critical').length,
        icon: 'carbon:warning-hex',
        accent: 'error' as const,
        valueColor: '#ef4444',
      },
      {
        title: t('network.firewall.feed.stats.high'),
        value: list.filter((tr) => tr.severity === 'high').length,
        icon: 'carbon:warning-alt',
        accent: 'warning' as const,
        valueColor: '#f59e0b',
      },
      {
        title: t('network.firewall.feed.stats.blocked'),
        value: list.filter((tr) => tr.action !== 'allow').length,
        icon: 'carbon:closed-caption-filled',
        accent: 'success' as const,
        valueColor: '#22c55e',
      },
    ];
  });

  async function loadDevices() {
    try {
      const res = await listFirewallDevices({ limit: 200 });
      devices.value = res.items;
    } catch {
      /* empty state */
    }
  }

  async function loadThreats() {
    loading.value = true;
    try {
      const res = await listFirewallThreats({
        severity: severityFilter.value ?? undefined,
        threatType: threatTypeFilter.value ?? undefined,
        deviceId: deviceFilter.value ?? undefined,
        srcIp: srcIp.value.trim() || undefined,
        dstIp: dstIp.value.trim() || undefined,
        limit: 500,
      });
      threats.value = res.items;
    } catch {
      threats.value = [];
    } finally {
      loading.value = false;
    }
  }

  function applyFilters() {
    void loadThreats();
  }

  function resetFilters() {
    severityFilter.value = null;
    threatTypeFilter.value = null;
    deviceFilter.value = null;
    srcIp.value = '';
    dstIp.value = '';
    void loadThreats();
  }

  onMounted(() => {
    void loadDevices();
    void loadThreats();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });
  watch(() => appStore.refreshInterval, () => startTimer());

  return {
    t,
    loading,
    threats,
    severityFilter,
    threatTypeFilter,
    deviceFilter,
    srcIp,
    dstIp,
    severityOptions,
    threatTypeOptions,
    deviceOptions,
    criticalCount,
    statCards,
    applyFilters,
    resetFilters,
  };
}
