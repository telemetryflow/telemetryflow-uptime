import { onMounted, onUnmounted, ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAppStore } from '@/store';
import {
  getFirewallOverview,
  listFirewallThreats,
  type FwmOverviewResponse,
  type FwmThreat,
} from '@/api/firewall-monitoring';
import { SEVERITY_COLOR } from './fwmFormat';

const EMPTY_OVERVIEW: FwmOverviewResponse = {
  summary: {
    devices: 0,
    threatsToday: 0,
    criticalThreats: 0,
    blockedToday: 0,
    allowedToday: 0,
    unusedRules: 0,
    permissiveRules: 0,
  },
  topThreatTypes: [],
  topSources: [],
};

export interface UsageItem {
  icon: string;
  color: string;
  name: string;
  value: string;
  percentage: number;
}

export interface TopListItem {
  label: string;
  value: number;
  displayValue?: string;
  percent: number;
  color?: string;
}

/**
 * Owns ALL Security Operations console state: the 8 KPI stat values, the
 * threat-type breakdown, top attacking sources, and the recent-threats feed —
 * plus the fetch + 30s auto-refresh lifecycle. `index.vue` is a thin
 * orchestrator over this composable.
 */
export function useFirewallOpsData() {
  const { t } = useI18n();
  const appStore = useAppStore();

  const loading = ref(true);
  const overview = ref<FwmOverviewResponse>({ ...EMPTY_OVERVIEW });
  const recentThreats = ref<FwmThreat[]>([]);

  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void loadAll(), appStore.refreshInterval);
    }
  }

  const summary = computed(() => overview.value.summary);

  // High-severity count derived from the recent-threats feed (real data).
  const highSeverityCount = computed(
    () => recentThreats.value.filter((tr) => tr.severity === 'high').length,
  );

  // ── 8 stat cards (mandatory row, first content block) ───────────────────────
  const statCards = computed(() => [
    {
      title: t('network.firewall.ops.stats.devices'),
      value: summary.value.devices,
      icon: 'carbon:firewall',
      accent: 'primary' as const,
    },
    {
      title: t('network.firewall.ops.stats.threatsToday'),
      value: summary.value.threatsToday,
      icon: 'carbon:warning',
      accent: 'info' as const,
    },
    {
      title: t('network.firewall.ops.stats.critical'),
      value: summary.value.criticalThreats,
      icon: 'carbon:warning-hex',
      accent: 'error' as const,
      valueColor: '#ef4444',
    },
    {
      title: t('network.firewall.ops.stats.high'),
      value: highSeverityCount.value,
      icon: 'carbon:warning-alt',
      accent: 'warning' as const,
      valueColor: '#f59e0b',
    },
    {
      title: t('network.firewall.ops.stats.blocked'),
      value: summary.value.blockedToday,
      icon: 'carbon:security',
      accent: 'success' as const,
      valueColor: '#22c55e',
    },
    {
      title: t('network.firewall.ops.stats.allowed'),
      value: summary.value.allowedToday,
      icon: 'carbon:checkmark-outline',
      accent: 'default' as const,
    },
    {
      title: t('network.firewall.ops.stats.unusedRules'),
      value: summary.value.unusedRules,
      icon: 'carbon:circle-dash',
      accent: 'warning' as const,
      valueColor: '#f59e0b',
    },
    {
      title: t('network.firewall.ops.stats.permissiveRules'),
      value: summary.value.permissiveRules,
      icon: 'carbon:unlocked',
      accent: 'error' as const,
      valueColor: '#ef4444',
    },
  ]);

  // ── Threat-type breakdown (TfoUsageMeter) ───────────────────────────────────
  const threatTypeItems = computed<UsageItem[]>(() => {
    const types = overview.value.topThreatTypes;
    const max = Math.max(...types.map((x) => x.count), 1);
    const palette = ['#ef4444', '#f59e0b', '#3b82f6', '#8b5cf6', '#14b8a6', '#94a3b8'];
    return types.map((x, i) => ({
      icon: 'carbon:virus',
      color: palette[i % palette.length],
      name: x.type,
      value: x.count.toLocaleString(),
      percentage: Math.round((x.count / max) * 100),
    }));
  });

  // ── Top attacking sources (TfoTopListCard) ──────────────────────────────────
  const topSources = computed<TopListItem[]>(() => {
    const sources = overview.value.topSources;
    const max = sources[0]?.count ?? 1;
    return sources.map((s) => ({
      label: s.srcIp,
      value: s.count,
      displayValue: s.count.toLocaleString(),
      percent: Math.round((s.count / max) * 100),
      color: SEVERITY_COLOR.critical,
    }));
  });

  // ── Fetch ───────────────────────────────────────────────────────────────────
  async function loadAll() {
    loading.value = true;
    try {
      const [ov, threats] = await Promise.all([
        getFirewallOverview(),
        listFirewallThreats({ limit: 15 }),
      ]);
      overview.value = ov;
      recentThreats.value = threats.items;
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
    threatTypeItems,
    topSources,
    recentThreats,
    refresh: loadAll,
  };
}
