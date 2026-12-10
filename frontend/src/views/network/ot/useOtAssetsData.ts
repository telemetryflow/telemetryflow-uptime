import { onMounted, onUnmounted, ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAppStore } from '@/store';
import { listOtmAssets, OTM_PROTOCOLS, type OtmAsset } from '@/api/ot-monitoring';

/** Owns the OT discovered-assets page state: protocol filter + global-interval refresh. */
export function useOtAssetsData() {
  const { t } = useI18n();
  const appStore = useAppStore();

  const loading = ref(true);
  const assets = ref<OtmAsset[]>([]);
  const protocolFilter = ref<string | null>(null);
  // Client-side free-text search over the loaded asset list.
  const search = ref("");

  const filteredAssets = computed(() => {
    const q = search.value.trim().toLowerCase();
    if (!q) return assets.value;
    return assets.value.filter((a) =>
      JSON.stringify(a ?? "").toLowerCase().includes(q),
    );
  });

  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void loadAssets(), appStore.refreshInterval);
    }
  }

  const protocolOptions = computed(() =>
    OTM_PROTOCOLS.map((p) => ({ label: p, value: p })),
  );

  // ── 4 stat cards (mandatory row) — derived from the asset list ──────────────
  const statCards = computed(() => {
    const list = assets.value;
    const uniq = (vals: string[]) => new Set(vals.filter(Boolean)).size;
    return [
      {
        title: t('network.ot.assets.stats.total'),
        value: list.length,
        icon: 'carbon:asset',
        accent: 'primary' as const,
      },
      {
        title: t('network.ot.assets.stats.vendors'),
        value: uniq(list.map((a) => a.vendor)),
        icon: 'carbon:enterprise',
        accent: 'info' as const,
      },
      {
        title: t('network.ot.assets.stats.protocols'),
        value: uniq(list.map((a) => a.protocol)),
        icon: 'carbon:connect',
        accent: 'success' as const,
        valueColor: '#22c55e',
      },
      {
        title: t('network.ot.assets.stats.models'),
        value: uniq(list.map((a) => a.model)),
        icon: 'carbon:chip',
        accent: 'default' as const,
      },
    ];
  });

  async function loadAssets() {
    loading.value = true;
    try {
      const res = await listOtmAssets({
        protocol: protocolFilter.value ?? undefined,
        limit: 500,
      });
      assets.value = res.items;
    } catch {
      assets.value = [];
    } finally {
      loading.value = false;
    }
  }

  function applyFilters() {
    void loadAssets();
  }
  function resetFilters() {
    protocolFilter.value = null;
    search.value = "";
    void loadAssets();
  }

  onMounted(() => {
    void loadAssets();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });
  watch(() => appStore.refreshInterval, () => startTimer());

  return {
    t,
    loading,
    assets,
    filteredAssets,
    search,
    statCards,
    protocolFilter,
    protocolOptions,
    applyFilters,
    resetFilters,
  };
}
