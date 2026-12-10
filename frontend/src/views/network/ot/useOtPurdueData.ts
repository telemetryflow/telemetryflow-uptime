import { onMounted, onUnmounted, ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAppStore } from '@/store';
import type { NodeGraphNode, NodeGraphEdge, NodeStatus } from '@/platform';
import {
  getOtmPurdueZones,
  type OtmPurdueZonesResponse,
} from '@/api/ot-monitoring';
import { purdueColor, PURDUE_META } from './otmFormat';

const EMPTY: OtmPurdueZonesResponse = { zones: [], links: [] };

/**
 * Owns the Purdue Map page state: the zone/link topology mapped into the shared
 * TfoNodeGraph node/edge shape, plus the mandatory 8-card stat row (per-level
 * zone counts + totals) and the global-interval refresh.
 */
export function useOtPurdueData() {
  const { t } = useI18n();
  const appStore = useAppStore();

  const loading = ref(true);
  const data = ref<OtmPurdueZonesResponse>({ ...EMPTY });

  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void loadPurdue(), appStore.refreshInterval);
    }
  }

  const violationCount = computed(() =>
    data.value.links.filter((l) => !l.allowed).reduce((s, l) => s + l.violationCount, 0),
  );

  // ── Mandatory 8-card stat row: 6 per-level zone counts + totals ─────────────
  const statCards = computed(() => {
    const levelCards = [5, 4, 3, 2, 1, 0].map((level) => {
      const zone = data.value.zones.find((z) => z.level === level);
      return {
        title: t('network.ot.purdue.short', { level }),
        value: zone?.deviceCount ?? 0,
        icon: PURDUE_META[level]?.icon ?? 'carbon:network-3',
        accent: 'default' as const,
        valueColor: purdueColor(level),
      };
    });
    return [
      {
        title: t('network.ot.purdue.stats.zones'),
        value: data.value.zones.length,
        icon: 'carbon:network-3',
        accent: 'primary' as const,
      },
      ...levelCards,
      {
        title: t('network.ot.purdue.stats.violations'),
        value: violationCount.value,
        icon: 'carbon:security',
        accent: 'error' as const,
        valueColor: '#ef4444',
      },
    ];
  });

  // ── TFO Filter (Purdue level + zone status) ─────────────────────────────────
  const filterLevel = ref<number[]>([]);
  const filterStatus = ref<string[]>([]);

  function zoneStatus(zoneId: string): NodeStatus {
    const touched = data.value.links.some(
      (l) => !l.allowed && (l.fromZone === zoneId || l.toZone === zoneId),
    );
    return touched ? 'degraded' : 'online';
  }

  const levelOptions = computed(() =>
    [5, 4, 3, 2, 1, 0].map((level) => ({
      label: t('network.ot.purdue.short', { level }),
      value: level,
    })),
  );
  const statusOptions = computed(() => [
    { label: t('network.shared.status.online'), value: 'online' },
    { label: t('network.shared.status.degraded'), value: 'degraded' },
  ]);

  // ── Zones → TfoNodeGraph nodes (color/level carried via meta + health) ──────
  const graphNodes = computed<NodeGraphNode[]>(() =>
    data.value.zones.map((z) => {
      const status = zoneStatus(z.id);
      return {
        id: z.id,
        label: z.name,
        kind: t('network.ot.purdue.short', { level: z.level }),
        status,
        health: Math.max(0.15, z.level / 5),
        meta: [
          { label: t('network.ot.purdue.meta.level'), value: String(z.level), color: purdueColor(z.level) },
          { label: t('network.ot.purdue.meta.policy'), value: z.policy },
          { label: t('network.ot.purdue.meta.devices'), value: String(z.deviceCount) },
        ],
      };
    }),
  );

  // ── Links → TfoNodeGraph edges (allowed=green, violation=red) ───────────────
  const graphEdges = computed<NodeGraphEdge[]>(() =>
    data.value.links.map((l) => ({
      source: l.fromZone,
      target: l.toZone,
      // utilization drives edge color: <70 green (allowed), >=90 red (violation)
      utilization: l.allowed ? 10 : 95,
      protocol: l.allowed
        ? t('network.ot.purdue.edge.allowed')
        : t('network.ot.purdue.edge.violation'),
      meta: [
        {
          label: t('network.ot.purdue.meta.policy'),
          value: l.allowed
            ? t('network.ot.purdue.edge.allowed')
            : t('network.ot.purdue.edge.violation'),
          color: l.allowed ? '#22c55e' : '#ef4444',
        },
        { label: t('network.ot.purdue.meta.violations'), value: String(l.violationCount) },
      ],
    })),
  );

  // Filtered graph (level + status) fed to the Purdue map.
  const visibleZoneIds = computed(
    () =>
      new Set(
        data.value.zones
          .filter(
            (z) =>
              (!filterLevel.value.length || filterLevel.value.includes(z.level)) &&
              (!filterStatus.value.length || filterStatus.value.includes(zoneStatus(z.id))),
          )
          .map((z) => z.id),
      ),
  );
  const filteredNodes = computed(() =>
    graphNodes.value.filter((n) => visibleZoneIds.value.has(n.id)),
  );
  const filteredEdges = computed(() =>
    graphEdges.value.filter(
      (e) => visibleZoneIds.value.has(e.source) && visibleZoneIds.value.has(e.target),
    ),
  );
  function resetPurdueFilters() {
    filterLevel.value = [];
    filterStatus.value = [];
  }

  async function loadPurdue() {
    loading.value = true;
    try {
      data.value = await getOtmPurdueZones();
    } catch {
      data.value = { ...EMPTY };
    } finally {
      loading.value = false;
    }
  }

  onMounted(() => {
    void loadPurdue();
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
    graphNodes,
    graphEdges,
    filteredNodes,
    filteredEdges,
    filterLevel,
    filterStatus,
    levelOptions,
    statusOptions,
    resetPurdueFilters,
    refresh: loadPurdue,
  };
}
