// usePostmortemsData — owns ALL state, fetching, timers and handlers for the
// Operations → Postmortems page. The view + section components stay
// presentational. A postmortem documents an incident's impact, response and
// lessons learned; drafts are created from an incident and flow through
// draft → in_review → published.
import { ref, computed, onMounted, onUnmounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useMessage } from "naive-ui";
import { useAppStore } from "@/store";
import { alertingApi } from "@/api/alerting";
import type { Postmortem, PostmortemStatus } from "@/api/alerting";
import type { StatPanelConfig } from "@/utils/stat-panel";

export function usePostmortemsData() {
  const appStore = useAppStore();
  const message = useMessage();
  const { t } = useI18n();

  const postmortems = ref<Postmortem[]>([]);
  const total = ref(0);
  const loading = ref(false);
  const selectedPostmortem = ref<Postmortem | null>(null);
  const statusFilter = ref<"all" | PostmortemStatus>("all");
  const search = ref("");
  const page = ref(1);
  const pageSize = ref(50);

  // Client-side free-text search over the loaded (server-filtered) page.
  const filteredPostmortems = computed(() => {
    const q = search.value.trim().toLowerCase();
    if (!q) return postmortems.value;
    return postmortems.value.filter((pm) =>
      JSON.stringify(pm ?? "").toLowerCase().includes(q),
    );
  });

  // ── Stat computeds — derived from the SAME server-filtered page the table
  // shows (statusFilter drives the fetch), so the panels always reflect what
  // the user is looking at. When status=selected, that status dominates the
  // counts; total reflects the filtered result set (result.total when known). ──
  const totalCount = computed(() =>
    statusFilter.value === "all" ? total.value : postmortems.value.length,
  );
  const draftCount = computed(
    () => postmortems.value.filter((pm) => pm.status === "draft").length,
  );
  const inReviewCount = computed(
    () => postmortems.value.filter((pm) => pm.status === "in_review").length,
  );
  const publishedCount = computed(
    () => postmortems.value.filter((pm) => pm.status === "published").length,
  );

  const statCards = computed<StatPanelConfig[]>(() => [
    { title: t("operations.postmortems.stats.total"), value: totalCount.value, icon: "carbon:document", accent: "primary", color: "primary", valueColor: "#6366f1", format: "number" },
    { title: t("operations.postmortems.stats.draft"), value: draftCount.value, icon: "carbon:document-blank", accent: "info", color: "info", valueColor: "#3b82f6", format: "number" },
    { title: t("operations.postmortems.stats.inReview"), value: inReviewCount.value, icon: "carbon:in-progress", accent: "warning", color: "warning", valueColor: "#f59e0b", format: "number" },
    { title: t("operations.postmortems.stats.published"), value: publishedCount.value, icon: "carbon:document-checked", accent: "success", color: "success", valueColor: "#22c55e", format: "number" },
  ]);

  async function refresh() {
    loading.value = true;
    try {
      const result = await alertingApi.listPostmortems({
        page: page.value,
        pageSize: pageSize.value,
        ...(statusFilter.value !== "all" ? { status: statusFilter.value } : {}),
      });
      postmortems.value = result.items;
      total.value = result.total;
    } catch (e) {
      console.error("[usePostmortemsData] refresh:", e);
    } finally {
      loading.value = false;
    }
  }

  function applyFilters() {
    page.value = 1;
    void refresh();
  }

  async function selectPostmortem(pm: Postmortem) {
    selectedPostmortem.value = pm;
    const full = await alertingApi.getPostmortem(pm.id);
    if (full && selectedPostmortem.value?.id === pm.id) {
      selectedPostmortem.value = full;
    }
  }

  function clearSelection() {
    selectedPostmortem.value = null;
  }

  /** Replace/refresh the selected postmortem in the local list. */
  function upsert(pm: Postmortem | null) {
    if (!pm) return;
    const idx = postmortems.value.findIndex((p) => p.id === pm.id);
    if (idx !== -1) postmortems.value[idx] = pm;
    else postmortems.value.unshift(pm);
    if (selectedPostmortem.value?.id === pm.id) selectedPostmortem.value = pm;
  }

  /** Create a draft from the most recent resolved incident. Returns the draft. */
  async function createDraft(): Promise<Postmortem | null> {
    const incidents = await alertingApi.listIncidents({ status: "resolved" });
    const source =
      incidents[0] ??
      (await alertingApi.listIncidents())[0] ??
      null;
    const draft = await alertingApi.createPostmortem(
      source?.id ?? "unknown-incident",
    );
    if (draft) {
      upsert(draft);
      await selectPostmortem(draft);
    }
    return draft;
  }

  /** Save editor fields — PUT /postmortems/:id */
  async function save(id: string, patch: Parameters<typeof alertingApi.updatePostmortem>[1]) {
    const updated = await alertingApi.updatePostmortem(id, patch);
    upsert(updated);
  }

  /** Submit for review — POST /postmortems/:id/submit */
  async function submit(id: string) {
    const updated = await alertingApi.submitPostmortem(id);
    upsert(updated);
  }

  /** Publish — POST /postmortems/:id/publish */
  async function publish(id: string) {
    const updated = await alertingApi.publishPostmortem(id);
    upsert(updated);
  }

  /** Unpublish (→ in_review) so the document can be edited — POST /postmortems/:id/unpublish */
  async function unpublish(id: string) {
    const updated = await alertingApi.unpublishPostmortem(id);
    upsert(updated);
  }

  /** Sync the incident's RCA content — POST /postmortems/:id/sync-rca */
  async function syncRca(id: string) {
    try {
      const updated = await alertingApi.syncPostmortemRca(id);
      if (updated) {
        upsert(updated);
        message.success(t("operations.postmortems.detail.rca.syncSuccess"));
      } else {
        message.warning(t("operations.postmortems.detail.rca.syncFailed"));
      }
    } catch (e) {
      // Surface the real reason — most commonly 409 "No completed RCA analysis
      // available" (the incident's RCA must be generated + completed first).
      const msg = e instanceof Error ? e.message : "";
      message.warning(
        msg || t("operations.postmortems.detail.rca.syncFailed"),
      );
    }
  }

  /** Delete — optimistic local removal. */
  async function remove(id: string) {
    const ok = await alertingApi.deletePostmortem(id);
    if (ok) {
      postmortems.value = postmortems.value.filter((pm) => pm.id !== id);
      if (selectedPostmortem.value?.id === id) clearSelection();
    }
    return ok;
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
    postmortems,
    filteredPostmortems,
    search,
    total,
    loading,
    selectedPostmortem,
    statusFilter,
    page,
    pageSize,
    // data
    statCards,
    totalCount,
    draftCount,
    inReviewCount,
    publishedCount,
    // actions
    refresh,
    applyFilters,
    selectPostmortem,
    clearSelection,
    createDraft,
    save,
    submit,
    publish,
    unpublish,
    syncRca,
    remove,
  };
}
