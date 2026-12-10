// useFlaresData — owns ALL state, fetching, timers and handlers for the
// Operations → Flares page. A flare is an agent diagnostic bundle (zip) stored
// on the platform. The view + section components stay presentational.
import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useAppStore } from "@/store";
import { flaresApi, isFlareLinked } from "@/api/flares";
import type { PublicFlare, FlareStatus } from "@/api/flares";
import type { StatPanelConfig } from "@/utils/stat-panel";

const STATUSES: FlareStatus[] = ["received", "scanned", "quarantined"];

/** Semantic color per lifecycle status (hex — never a CSS var on a canvas). */
export const FLARE_STATUS_COLOR: Record<FlareStatus, string> = {
  received: "#06b6d4", // info / neutral
  scanned: "#22c55e", // success / ok
  quarantined: "#ef4444", // danger / error
};

/** TfoBadge variant per status (received=info, scanned=success, quarantined=error). */
export function flareStatusVariant(status: FlareStatus): "info" | "success" | "error" {
  if (status === "scanned") return "success";
  if (status === "quarantined") return "error";
  return "info";
}

/** Human-readable byte size (IEC units) for a flare archive. */
export function formatFlareSize(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  const value = bytes / Math.pow(1024, i);
  return `${value.toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

/** Link filter options (all / only linked-to-incident / only unlinked). */
export type FlareLinkFilter = "all" | "linked" | "unlinked";

export function useFlaresData() {
  const appStore = useAppStore();
  const { t } = useI18n();

  const flares = ref<PublicFlare[]>([]);
  const loading = ref(false);
  const selectedFlare = ref<PublicFlare | null>(null);
  const downloadingId = ref<string | null>(null);

  const searchQuery = ref("");
  // Multi-select categorical filter (empty array = all statuses).
  const statusFilter = ref<FlareStatus[]>([]);
  const linkFilter = ref<FlareLinkFilter>("all");

  const HOUR_MS = 3_600_000;

  const filteredFlares = computed(() => {
    let list = flares.value;
    if (statusFilter.value.length)
      list = list.filter((f) => statusFilter.value.includes(f.status));
    if (linkFilter.value === "linked") list = list.filter((f) => isFlareLinked(f));
    else if (linkFilter.value === "unlinked") list = list.filter((f) => !isFlareLinked(f));
    const q = searchQuery.value.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (f) =>
          f.hostname.toLowerCase().includes(q) ||
          f.filename.toLowerCase().includes(q) ||
          f.sha256.toLowerCase().includes(q) ||
          (f.incidentRef?.toLowerCase().includes(q) ?? false) ||
          f.status.toLowerCase().includes(q),
      );
    }
    return list;
  });

  const totalCount = computed(() => filteredFlares.value.length);
  const receivedCount = computed(() => filteredFlares.value.filter((f) => f.status === "received").length);
  const scannedCount = computed(() => filteredFlares.value.filter((f) => f.status === "scanned").length);
  const quarantinedCount = computed(() => filteredFlares.value.filter((f) => f.status === "quarantined").length);

  const statCards = computed<StatPanelConfig[]>(() => [
    { title: t("operations.flares.stats.total"), value: totalCount.value, icon: "carbon:data-vis-1", accent: "primary", color: "primary", valueColor: "#6366f1", format: "number" },
    { title: t("operations.flares.stats.received"), value: receivedCount.value, icon: "carbon:download", accent: "info", color: "info", valueColor: FLARE_STATUS_COLOR.received, format: "number" },
    { title: t("operations.flares.stats.scanned"), value: scannedCount.value, icon: "carbon:security", accent: "success", color: "success", valueColor: FLARE_STATUS_COLOR.scanned, format: "number" },
    { title: t("operations.flares.stats.quarantined"), value: quarantinedCount.value, icon: "carbon:warning-alt", accent: "error", color: "error", valueColor: FLARE_STATUS_COLOR.quarantined, format: "number" },
  ]);

  /**
   * statusTrend — flares-over-time bucketed by hour, split by status. Derived
   * from each flare's real createdAt timestamp. Continuous 24-hour axis: every
   * hourly bucket exists (zero-filled) so the chart always spans the window.
   */
  const statusTrend = computed<Record<FlareStatus, [number, number][]>>(() => {
    const nowHour = Math.floor(Date.now() / HOUR_MS) * HOUR_MS;
    const base = nowHour - 23 * HOUR_MS;
    const buckets: Record<FlareStatus, Map<number, number>> = {
      received: new Map(),
      scanned: new Map(),
      quarantined: new Map(),
    };
    for (const f of filteredFlares.value) {
      const status = STATUSES.includes(f.status) ? f.status : "received";
      const hour = Math.floor(new Date(f.createdAt).getTime() / HOUR_MS) * HOUR_MS;
      buckets[status].set(hour, (buckets[status].get(hour) ?? 0) + 1);
    }
    const out = {} as Record<FlareStatus, [number, number][]>;
    for (const status of STATUSES) {
      out[status] = Array.from({ length: 24 }, (_, i) => {
        const ts = base + i * HOUR_MS;
        return [ts, buckets[status].get(ts) ?? 0] as [number, number];
      });
    }
    return out;
  });

  /** statusBreakdown — counts by lifecycle status (bar chart + legend). */
  const statusBreakdown = computed<Array<{ name: string; value: number; color: string }>>(() => [
    { name: t("operations.flares.status.received"), value: receivedCount.value, color: FLARE_STATUS_COLOR.received },
    { name: t("operations.flares.status.scanned"), value: scannedCount.value, color: FLARE_STATUS_COLOR.scanned },
    { name: t("operations.flares.status.quarantined"), value: quarantinedCount.value, color: FLARE_STATUS_COLOR.quarantined },
  ]);

  function selectFlare(f: PublicFlare) {
    selectedFlare.value = f;
  }

  /** Download a flare archive via the JWT-gated endpoint and save it locally. */
  async function download(id: string) {
    if (downloadingId.value) return;
    const flare = flares.value.find((f) => f.id === id);
    downloadingId.value = id;
    try {
      const blob = await flaresApi.download(id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = flare?.filename || `flare-${id}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error("[useFlaresData] download:", e);
    } finally {
      downloadingId.value = null;
    }
  }

  async function refresh() {
    loading.value = true;
    try {
      const res = await flaresApi.list();
      flares.value = res.items;
      // Keep the open detail panel in sync with refreshed data.
      if (selectedFlare.value) {
        selectedFlare.value = flares.value.find((f) => f.id === selectedFlare.value?.id) || null;
      }
    } catch (e) {
      console.error("[useFlaresData] refresh:", e);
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

  onMounted(async () => {
    await refresh();
    startTimer();
  });
  onUnmounted(() => {
    if (timer) clearInterval(timer);
  });
  watch(() => appStore.refreshInterval, () => startTimer());

  return {
    // state
    flares,
    loading,
    selectedFlare,
    downloadingId,
    searchQuery,
    statusFilter,
    linkFilter,
    // data
    filteredFlares,
    statCards,
    statusTrend,
    statusBreakdown,
    totalCount,
    receivedCount,
    scannedCount,
    quarantinedCount,
    // actions
    selectFlare,
    download,
    refresh,
  };
}
