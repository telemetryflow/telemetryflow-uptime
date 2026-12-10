// useRuleTemplatesData — state, filtering and "use template" flow for the
// Alert Rule Templates page. Template DATA comes from the rules-library.
import { ref, computed } from "vue";
import { useRouter } from "vue-router";
import {
  getAllRules,
  getCategoryDisplay,
  searchRules,
  type AlertRuleTemplate,
} from "@/utils/telemetry/alerts/rules-library";
import { useAlertsStore } from "@/store";
import { config } from "@/config";
import alertingApi from "@/api/alerting";
import type { AlertRule, AlertCondition } from "@/types";
import type { RuleFormPayload } from "./useAlertRulesData";

const OP_MAP: Record<string, AlertCondition["operator"]> = {
  gt: "gt",
  gte: "gte",
  lt: "lt",
  lte: "lte",
  eq: "eq",
  neq: "neq",
};

export function useRuleTemplatesData() {
  const store = useAlertsStore();
  const router = useRouter();

  const allTemplates = getAllRules();

  const catLabel = (cat: AlertRuleTemplate["category"]): string =>
    getCategoryDisplay(cat)?.label ?? String(cat);

  // ── Filters ────────────────────────────────────────────────────────────────
  const searchQuery = ref("");
  // Multi-select categorical filters (empty array = all).
  const categoryFilter = ref<string[]>([]);
  const severityFilter = ref<Array<AlertRuleTemplate["severity"]>>([]);
  const sourceFilter = ref<string[]>([]);

  const filteredTemplates = computed<AlertRuleTemplate[]>(() => {
    const q = searchQuery.value.trim();
    let list = q ? searchRules(q) : allTemplates;
    if (categoryFilter.value.length)
      list = list.filter((tpl) => categoryFilter.value.includes(tpl.category));
    if (severityFilter.value.length)
      list = list.filter((tpl) => severityFilter.value.includes(tpl.severity));
    if (sourceFilter.value.length)
      list = list.filter(
        (tpl) => !!tpl.source?.name && sourceFilter.value.includes(tpl.source.name),
      );
    return list;
  });

  // ── Select options ───────────────────────────────────────────────────────────
  const categoryOptions = computed(() => {
    const cats = Array.from(new Set(allTemplates.map((tpl) => tpl.category)));
    return cats.map((c) => ({ label: catLabel(c), value: c }));
  });
  const severityOptions = [
    { label: "Critical", value: "critical" },
    { label: "Warning", value: "warning" },
    { label: "Info", value: "info" },
  ];
  const sourceOptions = computed(() => {
    const srcs = Array.from(
      new Set(allTemplates.map((tpl) => tpl.source?.name).filter(Boolean)),
    ) as string[];
    return srcs.map((s) => ({ label: s, value: s }));
  });

  // ── Stats (for the 4-card stat row) ─────────────────────────────────────────
  const stats = computed(() => ({
    total: allTemplates.length,
    categories: new Set(allTemplates.map((tpl) => tpl.category)).size,
    critical: allTemplates.filter((tpl) => tpl.severity === "critical").length,
    warning: allTemplates.filter((tpl) => tpl.severity === "warning").length,
  }));

  function resetFilters() {
    searchQuery.value = "";
    categoryFilter.value = [];
    severityFilter.value = [];
    sourceFilter.value = [];
  }

  // ── "Use template" → create-rule flow ───────────────────────────────────────
  const showModal = ref(false);
  const templateRule = ref<AlertRule | null>(null);

  function toCondition(tpl: AlertRuleTemplate): AlertCondition {
    const c = tpl.conditions?.[0];
    return {
      operator: (c && OP_MAP[c.operator]) || "gt",
      threshold: c?.threshold ?? 0,
    };
  }

  /** Prefill the shared form modal from a template (create-from-template). */
  function openFromTemplate(tpl: AlertRuleTemplate) {
    templateRule.value = {
      id: "",
      name: tpl.name,
      description: tpl.description,
      enabled: true,
      query: tpl.promql || tpl.tfqlQuery || "",
      condition: toCondition(tpl),
      duration: tpl.forDuration || "5m",
      severity: tpl.severity,
      labels: tpl.labels ?? {},
      annotations: tpl.annotations ?? {},
      useDefaultChannels: true,
      channelIds: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    showModal.value = true;
  }

  /** Always CREATE (never update) — using a template makes a new rule. */
  async function saveFromTemplate(payload: RuleFormPayload) {
    if (!config.useMock) {
      await alertingApi.createRule({
        name: payload.name,
        description: payload.description,
        severity: payload.severity,
        conditions: [
          {
            field: "count",
            operator: payload.condition.operator,
            value: payload.condition.threshold,
            timeWindow: 300,
          },
        ],
        queryString: payload.query,
        queryLanguage: "tfql",
        evaluationInterval: "1m",
        forDuration: payload.duration || "5m",
      });
      await store.fetchRules();
    } else {
      store.createRule(payload.name, payload.query, payload.condition, payload.severity, {
        duration: payload.duration,
        description: payload.description,
        useDefaultChannels: payload.useDefaultChannels,
        channelIds: payload.channelIds,
      });
    }
    showModal.value = false;
    router.push("/operations/alerts/rules");
  }

  return {
    // filters
    searchQuery,
    categoryFilter,
    severityFilter,
    sourceFilter,
    categoryOptions,
    severityOptions,
    sourceOptions,
    filteredTemplates,
    stats,
    resetFilters,
    // use-template flow
    showModal,
    templateRule,
    openFromTemplate,
    saveFromTemplate,
    catLabel,
  };
}
