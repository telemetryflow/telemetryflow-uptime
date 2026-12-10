/**
 * useTraceAlerting
 *
 * Centralized "create / edit alert rule from a trace row" logic, mirroring the
 * pattern used by the Logs feature (LogsPatternsTab / LogsAlertsTab). Any trace
 * datatable (RED-metric operations, service-grouped traces, spans) can call
 * `openAlertForTarget(target)` to prefill and open the shared
 * `AlertRuleFormModal`, and `handleModalSave(payload)` to persist.
 *
 * Rules are stored through the generic alerting API with `queryTarget: "traces"`
 * (the same backend contract the logs flow uses with `queryTarget: "logs"`),
 * so no new store surface is fabricated — trace alerts are just alert rules
 * scoped to the traces query target.
 */
import { ref } from "vue";
import { useI18n } from "vue-i18n";
import config from "@/config";
import alertingApi from "@/api/alerting";
import { useAlertsStore } from "@/store";
import type { AlertRule, AlertCondition, AlertSeverity } from "@/types";
import type { LogAlertRule } from "@/types/log";

/** RED signal a trace alert targets. */
export type TraceAlertSignal = "error" | "duration" | "rate";

/** The row context an alert is created from (service / operation / signal). */
export interface TraceAlertTarget {
  service: string;
  operation?: string;
  signal?: TraceAlertSignal;
}

/**
 * Condition operators arrive from the backend as symbols (">", ">=") but the
 * modal expects word form ("gt", "gte"). This map normalizes both.
 */
const SYMBOL_TO_WORD: Record<string, AlertCondition["operator"]> = {
  ">": "gt",
  ">=": "gte",
  "<": "lt",
  "<=": "lte",
  "==": "eq",
  "=": "eq",
  "!=": "neq",
  gt: "gt",
  gte: "gte",
  lt: "lt",
  lte: "lte",
  eq: "eq",
  neq: "neq",
};

/** Sensible defaults per RED signal (label + starting condition). */
const SIGNAL_META: Record<
  TraceAlertSignal,
  { label: string; field: string; operator: AlertCondition["operator"]; threshold: number; severity: AlertSeverity }
> = {
  error: { label: "Error Rate", field: "error_rate", operator: "gt", threshold: 5, severity: "critical" },
  duration: { label: "P95 Latency", field: "duration_p95", operator: "gt", threshold: 1000, severity: "warning" },
  rate: { label: "Request Rate", field: "request_rate", operator: "gt", threshold: 100, severity: "info" },
};

/** Build the deterministic TFQL query used as the rule's identity. */
export function buildTraceAlertQuery(target: TraceAlertTarget): string {
  const parts = [`service="${target.service}"`];
  if (target.operation) parts.push(`operation="${target.operation}"`);
  return `traces{${parts.join(", ")}}`;
}

export function useTraceAlerting() {
  const { t } = useI18n();
  const alertsStore = useAlertsStore();

  /** Localized display label per RED signal (SIGNAL_META holds logic fields). */
  function signalLabel(signal: TraceAlertSignal): string {
    return t(`telemetry.traces.alert.signalLabel.${signal}`);
  }

  // Trace-scoped alert rules fetched from the backend (queryTarget: "traces").
  const traceAlertRules = ref<LogAlertRule[]>([]);

  // Modal state (mirrors the logs flow).
  const showAlertModal = ref(false);
  const editingAlertRule = ref<AlertRule | null>(null);
  const alertInitialName = ref("");
  const alertInitialDescription = ref("");
  const alertInitialQuery = ref("");

  /** Load trace-targeted rules + notification channels for the modal. */
  async function fetchTraceAlertRules() {
    try {
      await alertsStore.fetchChannels();
    } catch (e) {
      console.error("Failed to fetch notification channels:", e);
    }
    if (config.useMock) return;
    try {
      const { items } = await alertingApi.listRules({ queryTarget: "traces" });
      traceAlertRules.value = items;
    } catch (e) {
      console.error("Failed to fetch trace alert rules:", e);
    }
  }

  /** Find an existing rule matching a target's identity query. */
  function findRuleForTarget(target: TraceAlertTarget): LogAlertRule | undefined {
    const query = buildTraceAlertQuery(target);
    return traceAlertRules.value.find((r) => r.query === query);
  }

  /** Open the modal in EDIT mode if a rule already exists, else CREATE mode. */
  function openAlertForTarget(target: TraceAlertTarget) {
    const signal = target.signal ?? "error";
    const existing = findRuleForTarget(target);

    if (existing) {
      const rawOperator = existing.conditions?.[0]?.operator ?? ">";
      editingAlertRule.value = {
        id: existing.id,
        name: existing.name,
        query: existing.query,
        severity: existing.severity as AlertSeverity,
        condition: {
          operator: SYMBOL_TO_WORD[rawOperator] ?? "gt",
          threshold: existing.conditions?.[0]?.value ?? 0,
        },
        duration: existing.conditions?.[0]?.timeWindow
          ? `${Math.floor(existing.conditions[0].timeWindow / 60)}m`
          : "5m",
        description: existing.description,
        enabled: existing.enabled,
        labels: {},
        annotations: {},
        useDefaultChannels: existing.useDefaultChannels !== false,
        channelIds: existing.channelIds ?? [],
        createdAt: existing.createdAt,
        updatedAt: existing.updatedAt,
      } as AlertRule;
    } else {
      editingAlertRule.value = null;
      const label = signalLabel(signal);
      const opLabel = target.operation ? ` · ${target.operation}` : "";
      alertInitialName.value = t("telemetry.traces.alert.namePattern", {
        service: target.service,
        op: opLabel,
        label,
      });
      alertInitialDescription.value = t("telemetry.traces.alert.descPattern", {
        label: label.toLowerCase(),
        target: `${target.service}${target.operation ? ` (${target.operation})` : ""}`,
      });
      alertInitialQuery.value = buildTraceAlertQuery(target);
    }
    showAlertModal.value = true;
  }

  /** Persist create/update via the alerting API, then refresh + close. */
  async function handleModalSave(payload: {
    name: string;
    query: string;
    condition: AlertCondition;
    severity: AlertSeverity;
    duration: string;
    description?: string;
    useDefaultChannels: boolean;
    channelIds?: string[];
  }) {
    const conditions = [
      {
        field: "value",
        operator: payload.condition.operator,
        value: payload.condition.threshold,
        timeWindow: 300,
      },
    ];
    const notificationChannels =
      !payload.useDefaultChannels && payload.channelIds?.length
        ? payload.channelIds.map((id) => ({ channelId: id, sendOnResolve: true }))
        : undefined;

    if (editingAlertRule.value) {
      await alertingApi.updateRule(editingAlertRule.value.id, {
        name: payload.name,
        description: payload.description,
        severity: payload.severity,
        conditions,
        queryString: payload.query,
        queryLanguage: "tfql",
        queryTarget: "traces",
        notificationChannels,
      });
    } else {
      await alertingApi.createRule({
        name: payload.name,
        description: payload.description,
        severity: payload.severity,
        conditions,
        queryString: payload.query,
        queryLanguage: "tfql",
        queryTarget: "traces",
        evaluationInterval: "1m",
        forDuration: payload.duration,
        notificationChannels,
      });
    }
    await fetchTraceAlertRules();
    showAlertModal.value = false;
  }

  return {
    // state
    traceAlertRules,
    showAlertModal,
    editingAlertRule,
    alertInitialName,
    alertInitialDescription,
    alertInitialQuery,
    // actions
    fetchTraceAlertRules,
    findRuleForTarget,
    openAlertForTarget,
    handleModalSave,
  };
}
