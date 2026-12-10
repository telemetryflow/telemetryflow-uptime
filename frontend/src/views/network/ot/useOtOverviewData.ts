import { onMounted, onUnmounted, ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAppStore } from '@/store';
import {
  getOtmOverview,
  listOtmAlarms,
  type OtmOverviewResponse,
  type OtmAlarm,
} from '@/api/ot-monitoring';
import { purdueColor, PROTOCOL_COLOR, PURDUE_META } from './otmFormat';

const EMPTY_OVERVIEW: OtmOverviewResponse = {
  summary: {
    devices: 0,
    assets: 0,
    tags: 0,
    activeAlarms: 0,
    criticalAlarms: 0,
    purdueZones: 0,
    crossZoneViolations: 0,
    badQualityTags: 0,
  },
  byLevel: [],
  byProtocol: [],
};

export interface UsageItem {
  icon: string;
  color: string;
  name: string;
  value: string;
  percentage: number;
}

/**
 * Owns ALL OT Industrial overview state: the mandatory 8 KPI stat cards, the
 * "By Purdue Level" + "By Protocol" breakdowns, and the recent-alarms feed —
 * plus the fetch + 30s auto-refresh lifecycle. `index.vue` is a thin
 * orchestrator over this composable.
 */
export function useOtOverviewData() {
  const { t } = useI18n();
  const appStore = useAppStore();

  const loading = ref(true);
  const overview = ref<OtmOverviewResponse>({ ...EMPTY_OVERVIEW });
  const recentAlarms = ref<OtmAlarm[]>([]);

  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void loadAll(), appStore.refreshInterval);
    }
  }

  const summary = computed(() => overview.value.summary);

  // ── 8 stat cards (mandatory row, first content block) ───────────────────────
  const statCards = computed(() => [
    {
      title: t('network.ot.stats.devices'),
      value: summary.value.devices,
      icon: 'carbon:chip',
      accent: 'primary' as const,
    },
    {
      title: t('network.ot.stats.assets'),
      value: summary.value.assets,
      icon: 'carbon:asset',
      accent: 'info' as const,
    },
    {
      title: t('network.ot.stats.tags'),
      value: summary.value.tags,
      icon: 'carbon:tag',
      accent: 'default' as const,
    },
    {
      title: t('network.ot.stats.activeAlarms'),
      value: summary.value.activeAlarms,
      icon: 'carbon:warning-alt',
      accent: 'warning' as const,
      valueColor: '#f59e0b',
    },
    {
      title: t('network.ot.stats.criticalAlarms'),
      value: summary.value.criticalAlarms,
      icon: 'carbon:warning-hex',
      accent: 'error' as const,
      valueColor: '#ef4444',
    },
    {
      title: t('network.ot.stats.purdueZones'),
      value: summary.value.purdueZones,
      icon: 'carbon:network-3',
      accent: 'success' as const,
      valueColor: '#22c55e',
    },
    {
      title: t('network.ot.stats.crossZoneViolations'),
      value: summary.value.crossZoneViolations,
      icon: 'carbon:security',
      accent: 'error' as const,
      valueColor: '#ef4444',
    },
    {
      title: t('network.ot.stats.badQualityTags'),
      value: summary.value.badQualityTags,
      icon: 'carbon:warning-square',
      accent: 'warning' as const,
      valueColor: '#f59e0b',
    },
  ]);

  // ── By Purdue Level breakdown (TfoUsageMeter) ───────────────────────────────
  const levelItems = computed<UsageItem[]>(() => {
    const rows = overview.value.byLevel;
    const max = Math.max(...rows.map((x) => x.count), 1);
    return rows.map((x) => ({
      icon: PURDUE_META[x.level]?.icon ?? 'carbon:network-3',
      color: purdueColor(x.level),
      name: t('network.ot.purdue.levelName', {
        level: x.level,
        title: t(`network.ot.purdue.level.${x.level}`),
      }),
      value: x.count.toLocaleString(),
      percentage: Math.round((x.count / max) * 100),
    }));
  });

  // ── By Protocol breakdown (TfoUsageMeter) ───────────────────────────────────
  const protocolItems = computed<UsageItem[]>(() => {
    const rows = overview.value.byProtocol;
    const max = Math.max(...rows.map((x) => x.count), 1);
    return rows.map((x) => ({
      icon: 'carbon:connect',
      color: PROTOCOL_COLOR[x.protocol] ?? '#64748b',
      name: x.protocol,
      value: x.count.toLocaleString(),
      percentage: Math.round((x.count / max) * 100),
    }));
  });

  // ── Fetch ───────────────────────────────────────────────────────────────────
  async function loadAll() {
    loading.value = true;
    try {
      const [ov, alarms] = await Promise.all([
        getOtmOverview(),
        listOtmAlarms({ limit: 15 }),
      ]);
      overview.value = ov;
      recentAlarms.value = alarms.items;
    } catch {
      // surfaces via empty states
    } finally {
      loading.value = false;
    }
  }

  onMounted(() => {
    void loadAll();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });
  watch(() => appStore.refreshInterval, () => startTimer());

  return {
    t,
    loading,
    statCards,
    levelItems,
    protocolItems,
    recentAlarms,
    refresh: loadAll,
  };
}
