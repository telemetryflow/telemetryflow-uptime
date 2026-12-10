/**
 * Service Map Polling Composable
 * Handles real-time topology updates at the GLOBAL refresh interval (the topbar
 * auto-refresh dropdown — never a hardcoded value). 0 = off. Re-arms when the
 * global setting changes. Pauses when page is not visible, defers during user
 * interaction.
 */

import { ref, watch, onUnmounted } from "vue";
import { useAppStore } from "@/store";

export function useServiceMapPolling(fetchFn: () => Promise<void>) {
  const appStore = useAppStore();
  let intervalId: ReturnType<typeof setInterval> | null = null;
  const isPolling = ref(false);
  const isInteracting = ref(false);
  let pendingUpdate = false;

  // Arm the interval from the global refresh setting (skip when 0 = off).
  function arm() {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    if (appStore.refreshInterval > 0) {
      intervalId = setInterval(poll, appStore.refreshInterval);
    }
  }

  function onVisibilityChange() {
    if (document.hidden) {
      pause();
    } else {
      resume();
    }
  }

  async function poll() {
    if (isInteracting.value) {
      pendingUpdate = true;
      return;
    }
    try {
      await fetchFn();
    } catch (err) {
      console.warn("[ServiceMapPolling] Poll error:", err);
    }
  }

  function startPolling() {
    if (isPolling.value) return;
    isPolling.value = true;
    arm();
    document.addEventListener("visibilitychange", onVisibilityChange);
  }

  function stopPolling() {
    isPolling.value = false;
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
    document.removeEventListener("visibilitychange", onVisibilityChange);
  }

  function pause() {
    if (intervalId) {
      clearInterval(intervalId);
      intervalId = null;
    }
  }

  function resume() {
    if (isPolling.value && !intervalId) {
      arm();
      // Fetch immediately on resume
      poll();
    }
  }

  // Re-arm whenever the global refresh interval changes (dropdown), while polling.
  watch(
    () => appStore.refreshInterval,
    () => {
      if (isPolling.value && !document.hidden) arm();
    },
  );

  /** Call when user starts interacting (drag, pan, zoom) */
  function setInteracting(value: boolean) {
    isInteracting.value = value;
    if (!value && pendingUpdate) {
      pendingUpdate = false;
      poll();
    }
  }

  onUnmounted(() => {
    stopPolling();
  });

  return {
    isPolling,
    isInteracting,
    startPolling,
    stopPolling,
    setInteracting,
  };
}
