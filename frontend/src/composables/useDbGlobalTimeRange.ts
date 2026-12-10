import { computed, watch, onUnmounted } from 'vue';
import { useAppStore } from '@/store/app';

const STEP_MAP: Record<string, string> = {
  '5m': '1m',
  '10m': '1m',
  '15m': '1m',
  '30m': '1m',
  '45m': '1m',
  '1h': '1m',
  '3h': '1m',
  '6h': '1m',
  '12h': '1h',
  '24h': '1h',
  '2d': '1h',
  '7d': '1d',
  '14d': '1d',
  '30d': '1d',
  '90d': '1d',
};

const RANGE_LABEL_MAP: Record<string, string> = {
  '5m': '1h',
  '10m': '1h',
  '15m': '1h',
  '30m': '1h',
  '45m': '6h',
  '1h': '1h',
  '3h': '6h',
  '6h': '6h',
  '12h': '24h',
  '24h': '24h',
  '2d': '7d',
  '7d': '7d',
  '14d': '30d',
  '30d': '30d',
  '90d': '30d',
};

export function useDbGlobalTimeRange() {
  const appStore = useAppStore();

  const timeRange = computed(() => {
    const { start, end } = appStore.globalTimeRange;
    return {
      from: new Date(start).toISOString(),
      to: new Date(end).toISOString(),
    };
  });

  const step = computed(() => {
    const interval = appStore.globalInterval;
    return STEP_MAP[interval] ?? '1m';
  });

  const rangeLabel = computed(() => {
    return RANGE_LABEL_MAP[appStore.globalInterval] ?? '1h';
  });

  const durationMs = computed(() => {
    return appStore.globalTimeRange.end - appStore.globalTimeRange.start;
  });

  return {
    timeRange,
    step,
    rangeLabel,
    durationMs,
    globalInterval: computed(() => appStore.globalInterval),
    globalTimeRange: computed(() => appStore.globalTimeRange),
    /**
     * Re-run `callback` whenever the user changes the global time range OR the
     * refresh interval elapses. Also restarts the auto-refresh timer when the
     * refresh interval changes, and clears it on unmount. Binds a telemetry
     * view to the full TFO-Header control surface (range + autorefresh).
     */
    onTimeRangeChange: (callback: () => void) => {
      watch(() => appStore.globalTimeRange, callback, { deep: true });

      let refreshTimer: ReturnType<typeof setInterval> | null = null;
      const startTimer = () => {
        if (refreshTimer) clearInterval(refreshTimer);
        if (appStore.refreshInterval > 0) {
          refreshTimer = setInterval(callback, appStore.refreshInterval);
        }
      };
      watch(() => appStore.refreshInterval, startTimer);
      startTimer();
      onUnmounted(() => {
        if (refreshTimer) clearInterval(refreshTimer);
      });
    },
  };
}
