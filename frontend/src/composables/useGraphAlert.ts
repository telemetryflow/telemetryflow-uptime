/**
 * useGraphAlert — per-graph alert integration composable
 *
 * Manages the alert rule linked to a specific graph registry ID:
 *  - Fetches the existing AlertRule (identified by labels.graphId)
 *  - Exposes `alertEnabled` reactive state with toggle
 *  - Exposes available notification channels for selection
 *  - Creates or updates the AlertRule on demand (toggle ON / channel change)
 *  - Auto-captures the graph's defaultQueries as the alert queryString
 *
 * Usage:
 *   const { alertEnabled, toggleAlert, channels, selectedChannelIds, ... }
 *     = useGraphAlert("INF10001", "CPU Usage", definition.defaultQueries)
 */
import { ref, computed, onMounted } from "vue";
import { alertingApi } from "@/api/alerting";
import type { LogAlertRule } from "@/types";
import type { GraphDefaultQuery } from "@/constants/graphs/types";
import { computeAlertFingerprint } from "@/utils/alert-fingerprint";

/** Condition comparison symbol (backend/display) → form operator enum. */
const SYMBOL_TO_OPERATOR: Record<string, string> = {
  ">": "gt",
  ">=": "gte",
  "<": "lt",
  "<=": "lte",
  "=": "eq",
  "==": "eq",
  "!=": "neq",
};

/** Map a graph query dialect to the backend queryLanguage. */
function dialectToQueryLanguage(dialect?: string): string {
  if (dialect === "promql") return "promql";
  if (dialect === "tfql") return "tfql";
  if (dialect === "clickhouse") return "sql";
  return "condition";
}

/** Convert a timeWindow (seconds) back to a duration string (e.g. 300 → "5m"). */
function secondsToDurationStr(seconds?: number): string {
  if (!seconds || seconds <= 0) return "5m";
  if (seconds % 3600 === 0) return `${seconds / 3600}h`;
  if (seconds % 60 === 0) return `${seconds / 60}m`;
  return `${seconds}s`;
}

/** Payload emitted by AlertRuleFormModal's `save` event. */
export interface GraphAlertFormPayload {
  name: string;
  query: string;
  condition: { operator: string; threshold: number };
  severity: string;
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

export interface GraphAlertChannel {
  id: string;
  name: string;
  type: string;
  enabled: boolean;
}

export function useGraphAlert(
  graphId: string,
  graphTitle: string,
  defaultQueries: GraphDefaultQuery[] = [],
) {
  // ─── State ─────────────────────────────────────────────────────────────────

  const rule = ref<LogAlertRule | null>(null);
  const loadingRule = ref(false);
  const savingAlert = ref(false);
  const alertError = ref<string | null>(null);

  const channels = ref<GraphAlertChannel[]>([]);
  const loadingChannels = ref(false);

  /** IDs of channels selected for this graph's alert rule */
  const selectedChannelIds = ref<string[]>([]);

  // ─── Derived ───────────────────────────────────────────────────────────────

  const alertEnabled = computed(() => rule.value?.enabled === true);
  const hasRule = computed(() => rule.value !== null);
  const ruleId = computed(() => rule.value?.id ?? null);

  /** Primary query from the graph definition (first non-"none" dialect) */
  const primaryQuery = computed(
    () => defaultQueries.find((q) => q.dialect !== "none") ?? defaultQueries[0] ?? null,
  );

  /**
   * Stable identity fingerprint for THIS alert configuration. Derived from the
   * live rule when one exists, otherwise from the graph's default query. Used to
   * trace an alert back to its source graph/query and to link postmortems.
   */
  const fingerprint = computed(() => {
    const cond = rule.value?.conditions?.[0];
    if (rule.value) {
      return computeAlertFingerprint({
        graphId,
        queryLanguage: rule.value.queryLanguage,
        queryString: rule.value.query,
        operator: cond?.operator,
        threshold: cond?.value,
        duration: rule.value.duration ?? secondsToDurationStr(cond?.timeWindow),
      });
    }
    const q = primaryQuery.value;
    return computeAlertFingerprint({
      graphId,
      queryLanguage: dialectToQueryLanguage(q?.dialect),
      queryString: q?.expression,
    });
  });

  /**
   * Existing rule mapped to the shape AlertRuleFormModal consumes as its `rule`
   * prop (so the vertical form pre-fills query + threshold on EDIT). Returns
   * null when no rule exists yet (form opens in create mode).
   */
  const ruleFormInitial = computed(() => {
    const r = rule.value;
    if (!r) return null;
    const cond = r.conditions?.[0];
    return {
      id: r.id,
      name: r.name,
      description: r.description,
      query: r.query,
      severity: r.severity,
      duration: r.duration ?? secondsToDurationStr(cond?.timeWindow),
      useDefaultChannels: r.useDefaultChannels,
      channelIds: r.channelIds,
      condition: {
        operator: SYMBOL_TO_OPERATOR[cond?.operator ?? ""] ?? "gt",
        threshold: cond?.value ?? 0,
      },
      priority: r.priority,
      caption: r.caption,
      policy: r.policy,
      impactedResources: r.impactedResources,
      tags: r.tags,
    };
  });

  // ─── Fetch ─────────────────────────────────────────────────────────────────

  async function fetchRule() {
    loadingRule.value = true;
    try {
      rule.value = await alertingApi.getByGraphId(graphId);
      if (rule.value) {
        selectedChannelIds.value = rule.value.channelIds ?? [];
      }
    } finally {
      loadingRule.value = false;
    }
  }

  async function fetchChannels() {
    loadingChannels.value = true;
    try {
      channels.value = await alertingApi.listNotificationChannels();
    } finally {
      loadingChannels.value = false;
    }
  }

  // ─── Build rule payload from graph definition ──────────────────────────────

  /**
   * Construct the query + condition payload from the graph's defaultQueries.
   * The backend requires at least one condition; we derive it from the query.
   */
  function buildRulePayload() {
    const q = primaryQuery.value;

    // Map graph dialect to backend queryLanguage
    const queryLanguage = q
      ? q.dialect === "promql"
        ? "promql"
        : q.dialect === "tfql"
          ? "tfql"
          : q.dialect === "clickhouse"
            ? "sql"
            : "condition"
      : "condition";

    const queryString = q?.expression ?? "";

    // Derive condition metric: use graphId so the backend can correlate it
    // Operator ">=0" always fires → user configures threshold on alerts page
    const conditions = [
      {
        metric: graphId,
        aggregation: "avg",
        operator: ">=",
        threshold: 0,
        duration: "5m",
      },
    ];

    return { queryLanguage, queryString, conditions };
  }

  // ─── Toggle alert ON / OFF ─────────────────────────────────────────────────

  async function toggleAlert(): Promise<boolean> {
    savingAlert.value = true;
    alertError.value = null;
    try {
      if (!hasRule.value) {
        // No rule yet → create it with the graph's queries captured
        const { queryLanguage, queryString, conditions } = buildRulePayload();
        const created = await alertingApi.createRuleForGraph(
          graphId,
          graphTitle,
          selectedChannelIds.value,
          { queryLanguage, queryString, conditions },
        );
        if (!created) {
          alertError.value = "Failed to create alert rule. Check backend logs.";
          return false;
        }
        rule.value = created;
        // Enable immediately if channels are already selected
        if (selectedChannelIds.value.length > 0) {
          await alertingApi.enableRule(created.id);
          rule.value = { ...rule.value, enabled: true };
        }
      } else if (alertEnabled.value) {
        // Currently ON → disable
        await alertingApi.disableRule(ruleId.value!);
        if (rule.value) rule.value = { ...rule.value, enabled: false };
      } else {
        // Currently OFF → enable
        await alertingApi.enableRule(ruleId.value!);
        if (rule.value) rule.value = { ...rule.value, enabled: true };
      }
      return true;
    } catch (e: any) {
      alertError.value = e?.message ?? "Toggle failed";
      return false;
    } finally {
      savingAlert.value = false;
    }
  }

  // ─── Apply notification channels ───────────────────────────────────────────

  /** Returns true on success, false on failure (caller should keep modal open) */
  async function applyChannels(channelIds: string[]): Promise<boolean> {
    savingAlert.value = true;
    alertError.value = null;
    try {
      if (!hasRule.value) {
        // Create + enable with chosen channels, capturing graph queries
        const { queryLanguage, queryString, conditions } = buildRulePayload();
        const created = await alertingApi.createRuleForGraph(
          graphId,
          graphTitle,
          channelIds,
          { queryLanguage, queryString, conditions },
        );
        if (!created) {
          alertError.value = "Failed to create alert rule. Please try again.";
          return false;
        }
        rule.value = created;
        await alertingApi.enableRule(created.id);
        rule.value = { ...rule.value, enabled: true };
      } else {
        // Update existing rule channels
        const updated = await alertingApi.updateRule(ruleId.value!, {
          notificationChannels: channelIds.map((id) => ({
            channelId: id,
            sendOnResolve: true,
          })),
        });
        if (!updated) {
          alertError.value = "Failed to update notification channels.";
          return false;
        }
        if (rule.value) rule.value = { ...rule.value, channelIds };
        // Enable the rule if it was off
        if (!alertEnabled.value) {
          await alertingApi.enableRule(ruleId.value!);
          if (rule.value) rule.value = { ...rule.value, enabled: true };
        }
      }
      // Persist channel selection only on success
      selectedChannelIds.value = channelIds;
      return true;
    } catch (e: any) {
      alertError.value = e?.message ?? "Failed to apply channels";
      return false;
    } finally {
      savingAlert.value = false;
    }
  }

  // ─── Save from the full vertical form (query + threshold + condition) ───────

  /**
   * Create OR update the graph's alert rule from the AlertRuleFormModal payload.
   * Unlike toggleAlert (which hardcodes threshold 0), this persists the user's
   * query, operator, threshold, duration, severity and channels, and stamps the
   * rule's labels with the source `graphId` + stable `fingerprint` so the alert
   * is traceable to its origin graph/query. Returns true on success.
   */
  async function saveRuleFromForm(
    payload: GraphAlertFormPayload,
  ): Promise<boolean> {
    savingAlert.value = true;
    alertError.value = null;
    try {
      const queryLanguage = dialectToQueryLanguage(primaryQuery.value?.dialect);
      const fp = computeAlertFingerprint({
        graphId,
        queryLanguage,
        queryString: payload.query,
        operator: payload.condition.operator,
        threshold: payload.condition.threshold,
        duration: payload.duration,
      });
      const conditions = [
        {
          metric: graphId,
          aggregation: "avg",
          operator: payload.condition.operator,
          threshold: payload.condition.threshold,
          duration: payload.duration,
        },
      ];
      const channelIds = payload.useDefaultChannels
        ? []
        : (payload.channelIds ?? []);
      const notificationChannels = channelIds.map((id) => ({
        channelId: id,
        sendOnResolve: true,
      }));

      if (!hasRule.value) {
        const created = await alertingApi.createRule({
          name: payload.name || graphTitle,
          description: payload.description,
          severity: payload.severity,
          conditions,
          queryLanguage,
          queryString: payload.query || undefined,
          forDuration: payload.duration,
          notificationChannels,
          labels: { graphId, fingerprint: fp },
          priority: payload.priority,
          caption: payload.caption,
          policy: payload.policy,
          impactedResources: payload.impactedResources,
          tags: payload.tags,
        });
        if (!created) {
          alertError.value = "Failed to create alert rule. Check backend logs.";
          return false;
        }
        rule.value = created;
        await alertingApi.enableRule(created.id);
        rule.value = { ...rule.value, enabled: true };
      } else {
        const updated = await alertingApi.updateRule(ruleId.value!, {
          name: payload.name || graphTitle,
          description: payload.description,
          severity: payload.severity,
          conditions,
          queryString: payload.query || undefined,
          queryLanguage,
          notificationChannels,
          labels: { graphId, fingerprint: fp },
          priority: payload.priority,
          caption: payload.caption,
          policy: payload.policy ?? null,
          impactedResources: payload.impactedResources,
          tags: payload.tags,
        });
        if (!updated) {
          alertError.value = "Failed to update alert rule.";
          return false;
        }
        rule.value = updated;
        if (!alertEnabled.value) {
          await alertingApi.enableRule(ruleId.value!);
          if (rule.value) rule.value = { ...rule.value, enabled: true };
        }
      }
      selectedChannelIds.value = channelIds;
      return true;
    } catch (e: any) {
      alertError.value = e?.message ?? "Failed to save alert rule";
      return false;
    } finally {
      savingAlert.value = false;
    }
  }

  // ─── Init ──────────────────────────────────────────────────────────────────

  onMounted(() => {
    fetchRule();
    fetchChannels();
  });

  return {
    // State
    rule,
    alertEnabled,
    hasRule,
    ruleId,
    primaryQuery,
    fingerprint,
    ruleFormInitial,
    loadingRule,
    savingAlert,
    alertError,

    // Channels
    channels,
    loadingChannels,
    selectedChannelIds,

    // Actions
    toggleAlert,
    applyChannels,
    saveRuleFromForm,
    fetchRule,
    fetchChannels,
  };
}
