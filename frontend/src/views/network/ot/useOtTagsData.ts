import { onMounted, onUnmounted, ref, computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useAppStore } from '@/store';
import {
  listOtmTags,
  listOtmDevices,
  type OtmTag,
  type OtmDevice,
} from '@/api/ot-monitoring';

const QUALITIES = ['good', 'uncertain', 'bad'] as const;

/**
 * Owns the OT Tag Browser page state: device + quality filters, the tag list,
 * device options, and the global-interval refresh.
 */
export function useOtTagsData() {
  const { t } = useI18n();
  const appStore = useAppStore();

  const loading = ref(true);
  const tags = ref<OtmTag[]>([]);
  const devices = ref<OtmDevice[]>([]);

  const deviceFilter = ref<string | null>(null);
  const qualityFilter = ref<string | null>(null);

  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void loadTags(), appStore.refreshInterval);
    }
  }

  const deviceOptions = computed(() =>
    devices.value.map((d) => ({ label: d.name, value: d.id })),
  );
  const qualityOptions = computed(() =>
    QUALITIES.map((q) => ({ label: t(`network.ot.quality.${q}`), value: q })),
  );

  // ── 4 stat cards (mandatory row) — derived from the tag list ────────────────
  const statCards = computed(() => {
    const list = tags.value;
    return [
      {
        title: t('network.ot.tags.stats.total'),
        value: list.length,
        icon: 'carbon:tag',
        accent: 'primary' as const,
      },
      {
        title: t('network.ot.tags.stats.good'),
        value: list.filter((x) => x.lastQuality === 'good').length,
        icon: 'carbon:checkmark-filled',
        accent: 'success' as const,
        valueColor: '#22c55e',
      },
      {
        title: t('network.ot.tags.stats.uncertain'),
        value: list.filter((x) => x.lastQuality === 'uncertain').length,
        icon: 'carbon:help',
        accent: 'warning' as const,
        valueColor: '#f59e0b',
      },
      {
        title: t('network.ot.tags.stats.bad'),
        value: list.filter((x) => x.lastQuality === 'bad').length,
        icon: 'carbon:warning-square',
        accent: 'error' as const,
        valueColor: '#ef4444',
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

  async function loadTags() {
    loading.value = true;
    try {
      const res = await listOtmTags({
        deviceId: deviceFilter.value ?? undefined,
        quality: qualityFilter.value ?? undefined,
        limit: 1000,
      });
      tags.value = res.items;
    } catch {
      tags.value = [];
    } finally {
      loading.value = false;
    }
  }

  function applyFilters() {
    void loadTags();
  }
  function resetFilters() {
    deviceFilter.value = null;
    qualityFilter.value = null;
    void loadTags();
  }

  onMounted(() => {
    void loadDevices();
    void loadTags();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });
  watch(() => appStore.refreshInterval, () => startTimer());

  return {
    t,
    loading,
    tags,
    statCards,
    deviceFilter,
    qualityFilter,
    deviceOptions,
    qualityOptions,
    applyFilters,
    resetFilters,
  };
}
