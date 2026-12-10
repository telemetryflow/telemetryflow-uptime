import { onBeforeUnmount, onMounted, ref } from "vue";

/**
 * useInViewport — reports when `target` first enters (or nears) the viewport.
 *
 * Once visible it STAYS visible (we never re-hide) — this is used to defer
 * expensive chart fetch + ECharts init until the panel is actually on screen,
 * so a page with dozens of charts only queries the ~handful in view instead of
 * firing the whole herd on mount. `rootMargin` pre-loads slightly early so the
 * chart is ready by the time the user scrolls to it.
 *
 * Falls back to "always visible" when IntersectionObserver is unavailable (SSR,
 * old browsers) so content is never hidden.
 */
export function useInViewport(options: { rootMargin?: string } = {}) {
  const target = ref<HTMLElement | null>(null);
  const isVisible = ref(false);
  let observer: IntersectionObserver | null = null;

  onMounted(() => {
    if (typeof IntersectionObserver === "undefined" || !target.value) {
      isVisible.value = true;
      return;
    }
    observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          isVisible.value = true;
          observer?.disconnect();
          observer = null;
        }
      },
      { rootMargin: options.rootMargin ?? "300px" },
    );
    observer.observe(target.value);
  });

  onBeforeUnmount(() => {
    observer?.disconnect();
    observer = null;
  });

  return { target, isVisible };
}
