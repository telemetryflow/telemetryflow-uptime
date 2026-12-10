// useAlertRulesData — state, fetching and handlers for the Alert Rules page.
import { ref, computed, onMounted } from "vue";
import { useAlertsStore } from "@/store";
import { config } from "@/config";
import alertingApi from "@/api/alerting";
import type { AlertRule, AlertSeverity, AlertCondition } from "@/types";

export interface RuleFormPayload {
  name: string;
  query: string;
  condition: AlertCondition;
  severity: AlertSeverity;
  duration: string;
  description?: string;
  useDefaultChannels: boolean;
  channelIds?: string[];
  priority?: string;
  caption?: string;
  policy?: { name: string; description?: string; runbookUrl?: string };
  impactedResources?: string[];
  tags?: Array<{ key: string; value: string; category?: string }>;
}

export function useAlertRulesData() {
  const store = useAlertsStore();

  const searchQuery = ref("");
  // Multi-select categorical filters (empty array = all).
  const severityFilter = ref<AlertSeverity[]>([]);
  const statusFilter = ref<Array<"enabled" | "disabled">>([]);

  const showModal = ref(false);
  const editingRule = ref<AlertRule | null>(null);

  const rules = computed(() => store.rules);

  // Stat-panel row (real, derived) — Total / Enabled / Critical / Warning.
  const stats = computed(() => {
    const list = store.rules;
    return {
      total: list.length,
      enabled: list.filter((r) => r.enabled).length,
      critical: list.filter((r) => r.severity === "critical").length,
      warning: list.filter((r) => r.severity === "warning").length,
    };
  });

  const filteredRules = computed(() => {
    let list = store.rules;
    if (severityFilter.value.length)
      list = list.filter((r) => severityFilter.value.includes(r.severity));
    if (statusFilter.value.length)
      list = list.filter((r) =>
        statusFilter.value.some((s) => (s === "enabled" ? r.enabled : !r.enabled)),
      );
    const q = searchQuery.value.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.severity.toLowerCase().includes(q) ||
          (r.query || "").toLowerCase().includes(q) ||
          (r.description || "").toLowerCase().includes(q),
      );
    }
    return list;
  });

  function resetFilters() {
    searchQuery.value = "";
    severityFilter.value = [];
    statusFilter.value = [];
  }

  function openCreate() {
    editingRule.value = null;
    showModal.value = true;
  }
  function openEdit(rule: AlertRule) {
    editingRule.value = rule;
    showModal.value = true;
  }
  function toggle(id: string) {
    store.toggleRule(id);
  }
  function duplicate(id: string) {
    store.duplicateRule(id);
  }
  function remove(id: string) {
    store.deleteRule(id);
  }

  async function save(payload: RuleFormPayload) {
    const notifChannels =
      !payload.useDefaultChannels && payload.channelIds?.length
        ? payload.channelIds.map((id) => ({ channelId: id, sendOnResolve: true }))
        : undefined;

    if (!config.useMock) {
      const conditions = [
        { field: "count", operator: payload.condition.operator, value: payload.condition.threshold, timeWindow: 300 },
      ];
      if (editingRule.value) {
        await alertingApi.updateRule(editingRule.value.id, {
          name: payload.name,
          description: payload.description,
          severity: payload.severity,
          conditions,
          queryString: payload.query,
          // Preserve the rule's existing query language on edit — don't clobber
          // a promql/condition rule to tfql just because the form has no selector.
          queryLanguage: editingRule.value.queryLanguage || "tfql",
          notificationChannels: notifChannels,
          priority: payload.priority,
          caption: payload.caption,
          policy: payload.policy,
          impactedResources: payload.impactedResources,
          tags: payload.tags,
        });
      } else {
        await alertingApi.createRule({
          name: payload.name,
          description: payload.description,
          severity: payload.severity,
          conditions,
          queryString: payload.query,
          queryLanguage: "tfql",
          evaluationInterval: "1m",
          forDuration: payload.duration || "5m",
          notificationChannels: notifChannels,
          priority: payload.priority,
          caption: payload.caption,
          policy: payload.policy,
          impactedResources: payload.impactedResources,
          tags: payload.tags,
        });
      }
      await store.fetchRules();
    } else if (editingRule.value) {
      store.updateRule(editingRule.value.id, {
        name: payload.name,
        query: payload.query,
        condition: payload.condition,
        duration: payload.duration,
        severity: payload.severity,
        description: payload.description,
        useDefaultChannels: payload.useDefaultChannels,
        channelIds: payload.channelIds,
      });
    } else {
      store.createRule(payload.name, payload.query, payload.condition, payload.severity, {
        duration: payload.duration,
        description: payload.description,
        useDefaultChannels: payload.useDefaultChannels,
        channelIds: payload.channelIds,
      });
    }
  }

  onMounted(async () => {
    try {
      await store.fetchRules();
      await store.fetchChannels();
    } catch (e) {
      if (import.meta.env.DEV) console.error("[useAlertRulesData] mount:", e);
    }
  });

  return {
    searchQuery,
    severityFilter,
    statusFilter,
    showModal,
    editingRule,
    rules,
    stats,
    filteredRules,
    resetFilters,
    openCreate,
    openEdit,
    toggle,
    duplicate,
    remove,
    save,
  };
}
