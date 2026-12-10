import { describe, it, expect, vi, beforeEach } from "vitest";
import { createPinia, setActivePinia } from "pinia";

// ── Mocks ──────────────────────────────────────────────────────────────────
// The composable calls useI18n() from vue-i18n at the top of the function.
// Outside a component setup that throws "Must be called at the top of a setup
// function", so provide a minimal working stub for this isolated composable test.
// Route the composable's bare useI18n() to the app's real global composer so
// translations + interpolation resolve (raw `key => key` dropped both, breaking
// the signalLabel / namePattern assertions).
vi.mock("vue-i18n", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  const { i18n } = await import("@/platform/i18n");
  return { ...actual, useI18n: () => i18n.global };
});

vi.mock("@/config", () => ({
  default: { useMock: false },
  config: { useMock: false },
}));

const listRules = vi.fn();
const createRule = vi.fn();
const updateRule = vi.fn();
vi.mock("@/api/alerting", () => ({
  default: {
    listRules: (...a: unknown[]) => listRules(...a),
    createRule: (...a: unknown[]) => createRule(...a),
    updateRule: (...a: unknown[]) => updateRule(...a),
  },
}));

const fetchChannels = vi.fn().mockResolvedValue(undefined);
vi.mock("@/store", () => ({
  useAlertsStore: () => ({ fetchChannels }),
}));

import { useTraceAlerting, buildTraceAlertQuery } from "../useTraceAlerting";

const existingRule = {
  id: "rule-1",
  name: "checkout · pay P95 Latency Alert",
  description: "existing",
  query: 'traces{service="checkout", operation="pay"}',
  severity: "warning",
  enabled: true,
  conditions: [{ field: "value", operator: ">", value: 900, timeWindow: 600 }],
  useDefaultChannels: true,
  channelIds: [],
  createdAt: 1,
  updatedAt: 2,
};

describe("useTraceAlerting", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    listRules.mockReset().mockResolvedValue({ items: [], total: 0 });
    createRule.mockReset().mockResolvedValue({ id: "new" });
    updateRule.mockReset().mockResolvedValue({ id: "rule-1" });
    fetchChannels.mockClear();
  });

  it("builds a deterministic identity query", () => {
    expect(buildTraceAlertQuery({ service: "api", operation: "get" })).toBe(
      'traces{service="api", operation="get"}',
    );
    expect(buildTraceAlertQuery({ service: "api" })).toBe('traces{service="api"}');
  });

  it("fetchTraceAlertRules loads rules and channels", async () => {
    listRules.mockResolvedValue({ items: [existingRule], total: 1 });
    const a = useTraceAlerting();
    await a.fetchTraceAlertRules();
    expect(fetchChannels).toHaveBeenCalled();
    expect(listRules).toHaveBeenCalledWith({ queryTarget: "traces" });
    expect(a.traceAlertRules.value).toHaveLength(1);
  });

  it("openAlertForTarget prefills CREATE mode when no rule exists", () => {
    const a = useTraceAlerting();
    a.openAlertForTarget({ service: "cart", operation: "add", signal: "duration" });
    expect(a.showAlertModal.value).toBe(true);
    expect(a.editingAlertRule.value).toBeNull();
    expect(a.alertInitialName.value).toContain("cart");
    expect(a.alertInitialName.value).toContain("P95 Latency");
    expect(a.alertInitialQuery.value).toBe('traces{service="cart", operation="add"}');
    expect(a.alertInitialDescription.value).toContain("cart");
  });

  it("openAlertForTarget opens EDIT mode when a matching rule exists", async () => {
    listRules.mockResolvedValue({ items: [existingRule], total: 1 });
    const a = useTraceAlerting();
    await a.fetchTraceAlertRules();
    a.openAlertForTarget({ service: "checkout", operation: "pay", signal: "duration" });
    expect(a.showAlertModal.value).toBe(true);
    expect(a.editingAlertRule.value).not.toBeNull();
    expect(a.editingAlertRule.value?.id).toBe("rule-1");
    // symbol ">" normalized to "gt", timeWindow 600s -> "10m"
    expect(a.editingAlertRule.value?.condition.operator).toBe("gt");
    expect(a.editingAlertRule.value?.condition.threshold).toBe(900);
    expect(a.editingAlertRule.value?.duration).toBe("10m");
  });

  it("findRuleForTarget matches by query identity", async () => {
    listRules.mockResolvedValue({ items: [existingRule], total: 1 });
    const a = useTraceAlerting();
    await a.fetchTraceAlertRules();
    expect(a.findRuleForTarget({ service: "checkout", operation: "pay" })?.id).toBe("rule-1");
    expect(a.findRuleForTarget({ service: "nope" })).toBeUndefined();
  });

  it("handleModalSave creates a trace-targeted rule and closes modal", async () => {
    const a = useTraceAlerting();
    a.showAlertModal.value = true;
    a.editingAlertRule.value = null;
    await a.handleModalSave({
      name: "New",
      query: 'traces{service="x"}',
      condition: { operator: "gt", threshold: 5 },
      severity: "critical",
      duration: "5m",
      description: "d",
      useDefaultChannels: true,
    });
    expect(createRule).toHaveBeenCalledTimes(1);
    const payload = createRule.mock.calls[0][0];
    expect(payload.queryTarget).toBe("traces");
    expect(payload.queryString).toBe('traces{service="x"}');
    expect(payload.conditions[0]).toMatchObject({ operator: "gt", value: 5 });
    expect(updateRule).not.toHaveBeenCalled();
    expect(a.showAlertModal.value).toBe(false);
  });

  it("handleModalSave updates when editing an existing rule", async () => {
    const a = useTraceAlerting();
    a.editingAlertRule.value = { id: "rule-1" } as never;
    await a.handleModalSave({
      name: "Upd",
      query: 'traces{service="checkout", operation="pay"}',
      condition: { operator: "gte", threshold: 10 },
      severity: "warning",
      duration: "15m",
      useDefaultChannels: false,
      channelIds: ["c1"],
    });
    expect(updateRule).toHaveBeenCalledTimes(1);
    const [id, payload] = updateRule.mock.calls[0];
    expect(id).toBe("rule-1");
    expect(payload.queryTarget).toBe("traces");
    expect(payload.notificationChannels).toEqual([{ channelId: "c1", sendOnResolve: true }]);
    expect(createRule).not.toHaveBeenCalled();
  });
});
