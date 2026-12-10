/**
 * useRumSessionData — owns state/data for the RUM Session Detail page. Fetches a
 * single session (views + errors + resources timeline) by id from
 * /api/v2/rum/sessions/:sessionId, with global auto-refresh.
 */
import { ref, onMounted, onUnmounted, watch } from "vue";
import { useAppStore } from "@/store";
import { rumApi, type RumSessionDetail } from "@/api/rum";

export function useRumSessionData(sessionId: () => string) {
  const appStore = useAppStore();

  const loading = ref(false);
  const session = ref<RumSessionDetail | null>(null);

  async function refresh() {
    const id = sessionId();
    if (!id) return;
    loading.value = true;
    try {
      session.value = await rumApi.getSession(id);
    } finally {
      loading.value = false;
    }
  }

  let timer: ReturnType<typeof setInterval> | null = null;
  function startTimer() {
    if (timer) clearInterval(timer);
    if (appStore.refreshInterval > 0) {
      timer = setInterval(() => void refresh(), appStore.refreshInterval);
    }
  }

  onMounted(() => {
    void refresh();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });
  watch(() => appStore.refreshInterval, startTimer);
  watch(sessionId, () => void refresh());

  return { loading, session, refresh };
}
