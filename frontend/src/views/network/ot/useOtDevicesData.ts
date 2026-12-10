import { onMounted, onUnmounted, ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAppStore } from '@/store';
import {
  listOtmDevices,
  OTM_PROTOCOLS,
  OTM_PURDUE_LEVELS,
  type OtmDevice,
} from '@/api/ot-monitoring';
import { STATUS_VARIANT } from './otmFormat';

const STATUSES = ['up', 'degraded', 'down', 'unknown'] as const;

/** Owns the OT Devices page state: protocol/status/level filters + global-interval refresh. */
export function useOtDevicesData() {
  const { t } = useI18n();
  const appStore = useAppStore();

  const loading = ref(true);
  const devices = ref<OtmDevice[]>([]);

  const protocolFilter = ref<string | null>(null);
  const statusFilter = ref<string | null>(null);
  const levelFilter = ref<number | null>(null);

  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void loadDevices(), appStore.refreshInterval);
    }
  }

  const protocolOptions = computed(() =>
    OTM_PROTOCOLS.map((p) => ({ label: p, value: p })),
  );
  const statusOptions = computed(() =>
    STATUSES.map((s) => ({ label: t(`network.ot.status.${s}`), value: s })),
  );
  const levelOptions = computed(() =>
    OTM_PURDUE_LEVELS.map((l) => ({
      label: t('network.ot.purdue.levelName', { level: l, title: t(`network.ot.purdue.level.${l}`) }),
      value: l,
    })),
  );

  // ── 4 stat cards (mandatory row) — derived from the device list ─────────────
  const statCards = computed(() => {
    const list = devices.value;
    return [
      {
        title: t('network.ot.devices.stats.total'),
        value: list.length,
        icon: 'carbon:chip',
        accent: 'primary' as const,
      },
      {
        title: t('network.ot.devices.stats.up'),
        value: list.filter((d) => d.status === 'up').length,
        icon: 'carbon:checkmark-filled',
        accent: 'success' as const,
        valueColor: '#22c55e',
      },
      {
        title: t('network.ot.devices.stats.degraded'),
        value: list.filter((d) => d.status === 'degraded').length,
        icon: 'carbon:warning-alt',
        accent: 'warning' as const,
        valueColor: '#f59e0b',
      },
      {
        title: t('network.ot.devices.stats.down'),
        value: list.filter((d) => d.status === 'down').length,
        icon: 'carbon:warning-hex',
        accent: 'error' as const,
        valueColor: '#ef4444',
      },
    ];
  });

  async function loadDevices() {
    loading.value = true;
    try {
      const res = await listOtmDevices({
        protocol: protocolFilter.value ?? undefined,
        status: statusFilter.value ?? undefined,
        purdueLevel: levelFilter.value ?? undefined,
        limit: 500,
      });
      devices.value = res.items;
    } catch {
      devices.value = [];
    } finally {
      loading.value = false;
    }
  }

  function applyFilters() {
    void loadDevices();
  }
  function resetFilters() {
    protocolFilter.value = null;
    statusFilter.value = null;
    levelFilter.value = null;
    void loadDevices();
  }

  onMounted(() => {
    void loadDevices();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });
  watch(() => appStore.refreshInterval, () => startTimer());

  return {
    t,
    loading,
    devices,
    statCards,
    protocolFilter,
    statusFilter,
    levelFilter,
    protocolOptions,
    statusOptions,
    levelOptions,
    applyFilters,
    resetFilters,
    STATUS_VARIANT,
  };
}
