import { describe, it, expect, beforeEach, vi } from "vitest";
import { defineComponent, nextTick } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import { setActivePinia, createPinia } from "pinia";

vi.mock("@/config", () => ({ config: { useMock: false, appTitle: "TF" } }));

vi.mock("@/api/queue-nats-core", () => ({
  getClusterSummary: vi.fn(),
  getSubjects: vi.fn(),
  getMetrics: vi.fn(),
}));

import * as api from "@/api/queue-nats-core";
import { useNatsCoreOverview, tsOption } from "../nats-core/useNatsCoreOverview";

const mockSummary = {
  servers: 3,
  connections: 845,
  messagesPerSec: 15_900,
  slowConsumers: 1,
  subscriptions: 3_240,
};

const mockSubjects = [
  { subject: "orders.created", messagesPerSec: 4200, subscribers: 12, bytesPerSec: 5_400_000 },
  { subject: "payments.authorized", messagesPerSec: 2650, subscribers: 7, bytesPerSec: 3_100_000 },
  { subject: "audit.events", messagesPerSec: 410, subscribers: 3, bytesPerSec: 540_000 },
];

const mockMetrics = {
  in_msgs: [{ timestamp: "2026-01-01T00:00:00Z", metric_name: "m", avg: 8500, min: 0, max: 11000 }],
  out_msgs: [{ timestamp: "2026-01-01T00:01:00Z", metric_name: "m", avg: 8200, min: 0, max: 10800 }],
};

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: "/", name: "NatsCoreOverview", component: { template: "<div/>" } },
    { path: "/nats-core/:id", name: "QueueNatsCoreDetail", component: { template: "<div/>" } },
  ],
});

function makeHost() {
  return defineComponent({
    setup() {
      return useNatsCoreOverview();
    },
    template: "<div/>",
  });
}

async function mountHost() {
  const wrapper = mount(makeHost(), { global: { plugins: [router, createPinia()] } });
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.mocked(api.getClusterSummary).mockResolvedValue(mockSummary as never);
  vi.mocked(api.getSubjects).mockResolvedValue(mockSubjects as never);
  vi.mocked(api.getMetrics).mockResolvedValue(mockMetrics as never);
});

describe("tsOption (nats-core)", () => {
  it("builds multi-series option with time axis and tooltip", () => {
    const opt = tsOption([
      { name: "In", data: [[1, 100]], area: true, color: "#3b82f6" },
      { name: "Out", data: [[1, 90]], area: true, color: "#22c55e" },
    ]);
    expect(opt.xAxis).toMatchObject({ type: "time" });
    expect(opt.tooltip).toEqual({ trigger: "axis" });
    expect(Array.isArray(opt.series) ? opt.series.length : 0).toBe(2);
  });

  it("omits legend for single series", () => {
    const opt = tsOption([{ name: "x", data: [] }]);
    expect(opt.legend).toBeUndefined();
  });
});

describe("useNatsCoreOverview", () => {
  it("loads summary and subjects, topSubjects sorted desc by messagesPerSec", async () => {
    const w = await mountHost();
    // Vue 3 auto-unwraps refs on component instance — access without .value
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["loading"]).toBe(false);
    expect((vm["summary"] as typeof mockSummary)?.servers).toBe(3);
    expect((vm["subjects"] as unknown[]).length).toBe(3);
    const topSubjects = vm["topSubjects"] as Array<{ label: string; percent: number }>;
    expect(topSubjects[0].label).toBe("orders.created");
    expect(topSubjects[0].percent).toBe(100);
    expect(topSubjects[2].label).toBe("audit.events");
    const opt = vm["throughputOption"] as { series?: unknown };
    expect(Array.isArray(opt.series)).toBe(true);
  });

  it("goDetail navigates to QueueNatsCoreDetail", async () => {
    const push = vi.spyOn(router, "push");
    const w = await mountHost();
    const vm = w.vm as never as { goDetail: (id: string) => void };
    vm.goDetail("nats-core-prod");
    expect(push).toHaveBeenCalledWith({ name: "QueueNatsCoreDetail", params: { id: "nats-core-prod" } });
  });

  it("handles empty subjects (zero percent guard)", async () => {
    vi.mocked(api.getSubjects).mockResolvedValueOnce([] as never);
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown[]>;
    expect(vm["topSubjects"]).toEqual([]);
  });

  it("recovers from rejected fetch", async () => {
    vi.mocked(api.getClusterSummary).mockRejectedValueOnce(new Error("boom"));
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["summary"]).toBeNull();
    expect(vm["subjects"]).toEqual([]);
    expect(vm["loading"]).toBe(false);
  });

  it("reloads when globalTimeRange changes", async () => {
    const { useAppStore } = await import("@/store");
    const w = await mountHost();
    const store = useAppStore();
    vi.mocked(api.getClusterSummary).mockClear();
    store.globalTimeRange = { start: 1, end: 2 };
    await nextTick();
    await flushPromises();
    expect(api.getClusterSummary).toHaveBeenCalled();
  });
});
