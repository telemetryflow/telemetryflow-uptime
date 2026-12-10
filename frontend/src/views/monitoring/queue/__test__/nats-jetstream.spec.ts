import { describe, it, expect, beforeEach, vi } from "vitest";
import { defineComponent, nextTick } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import { setActivePinia, createPinia } from "pinia";

vi.mock("@/config", () => ({ config: { useMock: false, appTitle: "TF" } }));

vi.mock("@/api/queue-nats-jetstream", () => ({
  getClusterSummary: vi.fn(),
  getStreams: vi.fn(),
  getConsumers: vi.fn(),
  getMetrics: vi.fn(),
}));

import * as api from "@/api/queue-nats-jetstream";
import { useJetstreamOverview, tsOption } from "../nats-jetstream/useJetstreamOverview";

const mockSummary = {
  servers: 3,
  streams: 8,
  consumers: 12,
  messages: 2_736_000,
  storageBytes: 1_104_000_000,
  slowConsumers: 2,
};

const mockStreams = [
  { name: "ORDERS", subjects: 5, messages: 1_000_000, bytes: 500_000_000, consumers: 3, storage: "file" },
  { name: "EVENTS", subjects: 8, messages: 800_000, bytes: 400_000_000, consumers: 2, storage: "file" },
  { name: "AUDIT_LOG", subjects: 2, messages: 250_000, bytes: 120_000_000, consumers: 1, storage: "file" },
];

const mockConsumers = [
  { name: "orders-worker", stream: "ORDERS", pending: 120, ackPending: 8, delivered: 480_000 },
  { name: "events-archiver", stream: "EVENTS", pending: 40, ackPending: 2, delivered: 210_000 },
];

const mockMetrics = {
  messages: [{ timestamp: "2026-01-01T00:00:00Z", metric_name: "m", avg: 5_400_000, min: 0, max: 7_000_000 }],
  api_total: [{ timestamp: "2026-01-01T00:01:00Z", metric_name: "m", avg: 4200, min: 0, max: 5500 }],
  consumer_ack: [{ timestamp: "2026-01-01T00:02:00Z", metric_name: "m", avg: 3800, min: 0, max: 5000 }],
};

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: "/", name: "JetstreamOverview", component: { template: "<div/>" } },
    { path: "/nats-jetstream/:id", name: "QueueNatsJetstreamDetail", component: { template: "<div/>" } },
  ],
});

function makeHost() {
  return defineComponent({
    setup() {
      return useJetstreamOverview();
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
  vi.mocked(api.getStreams).mockResolvedValue(mockStreams as never);
  vi.mocked(api.getConsumers).mockResolvedValue(mockConsumers as never);
  vi.mocked(api.getMetrics).mockResolvedValue(mockMetrics as never);
});

describe("tsOption (nats-jetstream)", () => {
  it("builds option with axis tooltip for multiple series", () => {
    const opt = tsOption([
      { name: "Messages", data: [[1, 1000]], area: true },
      { name: "API total", data: [[1, 200]] },
    ]);
    // grid/legend are intentionally NOT set by the caller — TfoChart injects
    // the standard grid + legend stack (platform chart standard).
    expect(opt.legend).toBeUndefined();
    expect(opt.grid).toBeUndefined();
    expect(opt.tooltip).toEqual({ trigger: "axis" });
  });

  it("omits legend for single series", () => {
    const opt = tsOption([{ name: "x", data: [] }]);
    expect(opt.legend).toBeUndefined();
  });
});

describe("useJetstreamOverview", () => {
  it("loads summary, streams, consumers; topStreams sorted desc by messages", async () => {
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["loading"]).toBe(false);
    expect((vm["summary"] as typeof mockSummary)?.servers).toBe(3);
    expect((vm["streams"] as unknown[]).length).toBe(3);
    expect((vm["consumers"] as unknown[]).length).toBe(2);
    const topStreams = vm["topStreams"] as Array<{ label: string; percent: number }>;
    expect(topStreams[0].label).toBe("ORDERS");
    expect(topStreams[0].percent).toBe(100);
    expect(topStreams[1].label).toBe("EVENTS");
    const opt = vm["throughputOption"] as { series?: unknown };
    expect(Array.isArray(opt.series)).toBe(true);
  });

  it("goDetail navigates to QueueNatsJetstreamDetail", async () => {
    const push = vi.spyOn(router, "push");
    const w = await mountHost();
    const vm = w.vm as never as { goDetail: (id: string) => void };
    vm.goDetail("nats-js-prod");
    expect(push).toHaveBeenCalledWith({ name: "QueueNatsJetstreamDetail", params: { id: "nats-js-prod" } });
  });

  it("handles empty streams (zero percent guard)", async () => {
    vi.mocked(api.getStreams).mockResolvedValueOnce([] as never);
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown[]>;
    expect(vm["topStreams"]).toEqual([]);
  });

  it("recovers from rejected fetch", async () => {
    vi.mocked(api.getClusterSummary).mockRejectedValueOnce(new Error("boom"));
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["summary"]).toBeNull();
    expect(vm["streams"]).toEqual([]);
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
