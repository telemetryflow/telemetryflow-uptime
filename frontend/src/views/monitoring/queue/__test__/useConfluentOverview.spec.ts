import { describe, it, expect, beforeEach, vi } from "vitest";
import { defineComponent, nextTick } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import { setActivePinia, createPinia } from "pinia";

vi.mock("@/config", () => ({ config: { useMock: false, appTitle: "TF" } }));

vi.mock("@/api/queue-confluent-kafka", () => ({
  getClusterSummary: vi.fn(),
  getTopics: vi.fn(),
  getConsumerGroups: vi.fn(),
  getMetrics: vi.fn(),
}));

import * as api from "@/api/queue-confluent-kafka";
import { useConfluentOverview, tsOption } from "../confluent-kafka/useConfluentOverview";

const mockSummary = {
  brokers: 5,
  topics: 8,
  partitions: 83,
  messagesInPerSec: 52340,
  messagesOutPerSec: 48120,
  totalConsumerLag: 3628,
  underReplicatedPartitions: 2,
  schemaRegistryCount: 145,
  connectConnectors: 12,
  connectTasks: 48,
  ksqlQueries: 8,
};

const mockTopics = [
  { name: "orders.events", partitions: 12, replicationFactor: 3, messagesPerSec: 8420, sizeBytes: 4_812_000_000, consumerLag: 320 },
  { name: "payments.transactions", partitions: 8, replicationFactor: 3, messagesPerSec: 5210, sizeBytes: 2_340_000_000, consumerLag: 180 },
];

const mockGroups = [
  { groupId: "order-processor", state: "Stable", members: 6, topics: 2, totalLag: 320 },
  { groupId: "analytics-loader", state: "Stable", members: 8, topics: 3, totalLag: 2100 },
];

const mockMetrics = {
  messages_in_per_sec: [{ timestamp: "2026-01-01T00:00:00Z", metric_name: "m", avg: 1000, min: 0, max: 2000 }],
  messages_out_per_sec: [{ timestamp: "2026-01-01T00:00:00Z", metric_name: "m", avg: 900, min: 0, max: 1800 }],
};

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: "/", name: "QueueConfluentKafkaOverview", component: { template: "<div/>" } },
    { path: "/confluent/:id", name: "QueueConfluentKafkaDetail", component: { template: "<div/>" } },
  ],
});

function makeHost() {
  return defineComponent({
    setup() { return useConfluentOverview(); },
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
  vi.mocked(api.getTopics).mockResolvedValue(mockTopics as never);
  vi.mocked(api.getConsumerGroups).mockResolvedValue(mockGroups as never);
  vi.mocked(api.getMetrics).mockResolvedValue(mockMetrics as never);
});

describe("tsOption", () => {
  it("builds a multi-series option with axis tooltip", () => {
    const opt = tsOption([
      { name: "a", data: [[1, 2]], area: true, color: "blue" },
      { name: "b", data: [[1, 3]] },
    ]);
    expect(opt.tooltip).toEqual({ trigger: "axis" });
    // grid/legend are intentionally NOT set by the caller — TfoChart injects
    // the standard grid + legend stack (platform chart standard).
    expect(opt.legend).toBeUndefined();
    expect(opt.grid).toBeUndefined();
    expect(Array.isArray(opt.series) ? opt.series.length : 0).toBe(2);
  });

  it("omits legend for single series", () => {
    const opt = tsOption([{ name: "a", data: [] }]);
    expect(opt.legend).toBeUndefined();
  });

  it("applies area style when area=true", () => {
    const opt = tsOption([{ name: "a", data: [], area: true }]);
    const s = (opt.series as { areaStyle?: { opacity: number } }[])[0];
    expect(s.areaStyle?.opacity).toBe(0.12);
  });

  it("applies color to itemStyle and lineStyle", () => {
    const opt = tsOption([{ name: "a", data: [], color: "#ff0000" }]);
    const s = (opt.series as { itemStyle?: { color: string }; lineStyle?: { color: string } }[])[0];
    expect(s.itemStyle?.color).toBe("#ff0000");
    expect(s.lineStyle?.color).toBe("#ff0000");
  });
});

describe("useConfluentOverview", () => {
  it("loads summary, topics, groups on mount", async () => {
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["loading"]).toBe(false);
    expect((vm["summary"] as typeof mockSummary)?.brokers).toBe(5);
    expect((vm["topics"] as unknown[]).length).toBe(2);
    expect((vm["consumerGroups"] as unknown[]).length).toBe(2);
  });

  it("topTopics derives correct percent=100 for max entry", async () => {
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    const topTopics = vm["topTopics"] as Array<{ label: string; percent: number }>;
    expect(topTopics[0].label).toBe("orders.events");
    expect(topTopics[0].percent).toBe(100);
  });

  it("topConsumerGroups derives correct percent=100 for max entry", async () => {
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    const topGroups = vm["topConsumerGroups"] as Array<{ label: string; percent: number }>;
    expect(topGroups[0].percent).toBe(100);
  });

  it("throughputOption has series array", async () => {
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    const opt = vm["throughputOption"] as { series?: unknown };
    expect(Array.isArray(opt.series)).toBe(true);
  });

  it("statValueMap includes brokers and schemaRegistryCount", async () => {
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    const svm = vm["statValueMap"] as Record<string, number>;
    expect(svm["brokers"]).toBe(5);
    expect(svm["schemaRegistryCount"]).toBe(145);
  });

  it("goDetail navigates to QueueConfluentKafkaDetail", async () => {
    const push = vi.spyOn(router, "push");
    const w = await mountHost();
    const vm = w.vm as never as { goDetail: (id: string) => void };
    vm.goDetail("confluent-prod");
    expect(push).toHaveBeenCalledWith({ name: "QueueConfluentKafkaDetail", params: { id: "confluent-prod" } });
  });

  it("handles empty topics and groups (zero percent guards)", async () => {
    vi.mocked(api.getTopics).mockResolvedValueOnce([] as never);
    vi.mocked(api.getConsumerGroups).mockResolvedValueOnce([] as never);
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown[]>;
    expect(vm["topTopics"]).toEqual([]);
    expect(vm["topConsumerGroups"]).toEqual([]);
  });

  it("recovers from rejected fetch (error branch)", async () => {
    vi.mocked(api.getClusterSummary).mockRejectedValueOnce(new Error("boom"));
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["summary"]).toBeNull();
    expect(vm["topics"]).toEqual([]);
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
