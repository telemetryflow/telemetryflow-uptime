import { onMounted, onUnmounted, ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAppStore } from '@/store';
import {
  listOtmAlarms,
  listOtmDevices,
  OTM_SEVERITY_ORDER,
  OTM_ALARM_STATES,
  type OtmAlarm,
  type OtmDevice,
} from '@/api/ot-monitoring';

/**
 * Owns the OT Alarm Console page state: severity / device / state filters, the
 * alarm list, device options, and the global-interval refresh.
 */
export function useOtAlarmsData() {
  const { t } = useI18n();
  const appStore = useAppStore();

  const loading = ref(true);
  const alarms = ref<OtmAlarm[]>([]);
  const devices = ref<OtmDevice[]>([]);

  const severityFilter = ref<string | null>(null);
  const deviceFilter = ref<string | null>(null);
  const stateFilter = ref<string | null>(null);

  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void loadAlarms(), appStore.refreshInterval);
    }
  }

  const severityOptions = computed(() =>
    OTM_SEVERITY_ORDER.map((s) => ({ label: t(`network.ot.severity.${s}`), value: s })),
  );
  const stateOptions = computed(() =>
    OTM_ALARM_STATES.map((s) => ({ label: t(`network.ot.alarmState.${s}`), value: s })),
  );
  const deviceOptions = computed(() =>
    devices.value.map((d) => ({ label: d.name, value: d.id })),
  );

  // ── 4 stat cards (mandatory row) — derived from the alarm list ──────────────
  const statCards = computed(() => {
    const list = alarms.value;
    return [
      {
        title: t('network.ot.alarms.stats.total'),
        value: list.length,
        icon: 'carbon:alarm',
        accent: 'primary' as const,
      },
      {
        title: t('network.ot.alarms.stats.critical'),
        value: list.filter((a) => a.severity === 'critical').length,
        icon: 'carbon:warning-hex',
        accent: 'error' as const,
        valueColor: '#ef4444',
      },
      {
        title: t('network.ot.alarms.stats.active'),
        value: list.filter((a) => a.state === 'active').length,
        icon: 'carbon:warning-alt',
        accent: 'warning' as const,
        valueColor: '#f59e0b',
      },
      {
        title: t('network.ot.alarms.stats.acknowledged'),
        value: list.filter((a) => a.state === 'acknowledged').length,
        icon: 'carbon:checkmark-outline',
        accent: 'info' as const,
      },
    ];
  });

  async function loadDevices() {
    try {
      const res = await listOtmDevices({ limit: 500 });
      devices.value = res.items;
    } catch {
      /* empty state */
    }
  }

  async function loadAlarms() {
    loading.value = true;
    try {
      const res = await listOtmAlarms({
        severity: severityFilter.value ?? undefined,
        deviceId: deviceFilter.value ?? undefined,
        state: stateFilter.value ?? undefined,
        limit: 500,
      });
      alarms.value = res.items;
    } catch {
      alarms.value = [];
    } finally {
      loading.value = false;
    }
  }

  function applyFilters() {
    void loadAlarms();
  }
  function resetFilters() {
    severityFilter.value = null;
    deviceFilter.value = null;
    stateFilter.value = null;
    void loadAlarms();
  }

  onMounted(() => {
    void loadDevices();
    void loadAlarms();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });
  watch(() => appStore.refreshInterval, () => startTimer());

  return {
    t,
    loading,
    alarms,
    statCards,
    severityFilter,
    deviceFilter,
    stateFilter,
    severityOptions,
    stateOptions,
    deviceOptions,
    applyFilters,
    resetFilters,
  };
}
