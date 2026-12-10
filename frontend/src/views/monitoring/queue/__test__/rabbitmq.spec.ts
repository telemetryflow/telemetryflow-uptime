import { describe, it, expect, beforeEach, vi } from "vitest";
import { defineComponent, nextTick } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import { setActivePinia, createPinia } from "pinia";

vi.mock("@/config", () => ({ config: { useMock: false, appTitle: "TF" } }));

vi.mock("@/api/queue-rabbitmq", () => ({
  getClusterSummary: vi.fn(),
  getQueues: vi.fn(),
  getExchanges: vi.fn(),
  getMetrics: vi.fn(),
}));

import * as api from "@/api/queue-rabbitmq";
import { useRabbitmqOverview } from "../rabbitmq/useRabbitmqOverview";

const mockSummary = {
  nodes: 3,
  queues: 8,
  messagesReady: 12740,
  messagesUnacked: 907,
  publishRate: 4200,
  deliverRate: 3950,
  consumers: 31,
};

const mockQueues = [
  { name: "telemetry.metrics", vhost: "/", messagesReady: 4200, messagesUnacked: 320, consumers: 8, messageRate: 1850, state: "running" as const },
  { name: "telemetry.logs", vhost: "/", messagesReady: 3100, messagesUnacked: 210, consumers: 6, messageRate: 1420, state: "running" as const },
  { name: "notifications.email", vhost: "notify", messagesReady: 180, messagesUnacked: 12, consumers: 2, messageRate: 95, state: "idle" as const },
];

const mockExchanges = [
  { name: "telemetry.topic", type: "topic" as const, vhost: "/", messageRateIn: 4250, messageRateOut: 4180 },
  { name: "amq.direct", type: "direct" as const, vhost: "/", messageRateIn: 1640, messageRateOut: 1620 },
];

const mockMetrics = {
  publish_rate: [{ timestamp: "2026-01-01T00:00:00Z", metric_name: "m", avg: 4200, min: 0, max: 6000 }],
  deliver_rate: [{ timestamp: "2026-01-01T00:01:00Z", metric_name: "m", avg: 3950, min: 0, max: 5500 }],
};

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: "/", name: "RabbitmqOverview", component: { template: "<div/>" } },
    { path: "/rabbitmq/:id", name: "QueueRabbitmqDetail", component: { template: "<div/>" } },
  ],
});

function makeHost() {
  return defineComponent({
    setup() {
      return useRabbitmqOverview();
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
  vi.mocked(api.getQueues).mockResolvedValue(mockQueues as never);
  vi.mocked(api.getExchanges).mockResolvedValue(mockExchanges as never);
  vi.mocked(api.getMetrics).mockResolvedValue(mockMetrics as never);
});

describe("useRabbitmqOverview", () => {
  it("loads summary, queues, exchanges on mount", async () => {
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["loading"]).toBe(false);
    expect((vm["summary"] as typeof mockSummary)?.nodes).toBe(3);
    expect((vm["queues"] as unknown[]).length).toBe(3);
    expect((vm["exchanges"] as unknown[]).length).toBe(2);
    const topQueues = vm["topQueues"] as Array<{ label: string; percent: number }>;
    expect(topQueues[0].label).toBe("telemetry.metrics");
    expect(topQueues[0].percent).toBe(100);
    const opt = vm["throughputOption"] as { series?: unknown };
    expect(Array.isArray(opt.series)).toBe(true);
  });

  it("goDetail navigates to QueueRabbitmqDetail", async () => {
    const push = vi.spyOn(router, "push");
    const w = await mountHost();
    const vm = w.vm as never as { goDetail: (id: string) => void };
    vm.goDetail("rabbitmq-prod");
    expect(push).toHaveBeenCalledWith({ name: "QueueRabbitmqDetail", params: { id: "rabbitmq-prod" } });
  });

  it("handles empty queues (zero percent guard)", async () => {
    vi.mocked(api.getQueues).mockResolvedValueOnce([] as never);
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown[]>;
    expect(vm["topQueues"]).toEqual([]);
  });

  it("recovers from rejected fetch", async () => {
    vi.mocked(api.getClusterSummary).mockRejectedValueOnce(new Error("boom"));
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["summary"]).toBeNull();
    expect(vm["queues"]).toEqual([]);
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
