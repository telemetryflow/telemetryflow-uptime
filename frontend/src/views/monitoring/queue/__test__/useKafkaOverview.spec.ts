import { describe, it, expect, beforeEach, vi } from "vitest";
import { defineComponent, nextTick } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import { setActivePinia, createPinia } from "pinia";

vi.mock("@/config", () => ({ config: { useMock: false, appTitle: "TF" } }));

const summary = {
  brokers: 9,
  topics: 3,
  partitions: 30,
  messagesInPerSec: 20000,
  messagesOutPerSec: 24000,
  totalConsumerLag: 5000,
  underReplicatedPartitions: 2,
};
const topics = [
  { name: "t1", partitions: 6, replicationFactor: 3, messagesPerSec: 9000, sizeBytes: 100, consumerLag: 10 },
  { name: "t2", partitions: 9, replicationFactor: 2, messagesPerSec: 3000, sizeBytes: 200, consumerLag: 40 },
];
const groups = [
  { groupId: "g1", state: "Stable", members: 3, topics: 2, totalLag: 4000 },
  { groupId: "g2", state: "Empty", members: 0, topics: 1, totalLag: 100 },
];
const metrics = {
  messages_in_per_sec: [{ timestamp: "2026-01-01T00:00:00Z", metric_name: "m", avg: 1, min: 0, max: 2 }],
  bytes_out_per_sec: [{ timestamp: "2026-01-01T00:01:00Z", metric_name: "m", avg: 2, min: 0, max: 3 }],
  consumer_lag: [{ timestamp: "2026-01-01T00:00:00Z", metric_name: "m", avg: 5, min: 0, max: 6 }],
  request_latency_ms: [{ timestamp: "2026-01-01T00:00:00Z", metric_name: "m", avg: 3, min: 0, max: 4 }],
};

vi.mock("@/api/queue-kafka", () => ({
  getClusterSummary: vi.fn(),
  getTopics: vi.fn(),
  getConsumerGroups: vi.fn(),
  getMetrics: vi.fn(),
}));

import * as api from "@/api/queue-kafka";
import { useKafkaOverview, tsOption } from "../kafka/useKafkaOverview";

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: "/", name: "QueueKafkaOverview", component: { template: "<div/>" } },
    { path: "/k/:id", name: "QueueKafkaDetail", component: { template: "<div/>" } },
  ],
});

function host() {
  return defineComponent({
    setup() {
      return useKafkaOverview();
    },
    template: "<div/>",
  });
}

async function mountHost() {
  const Host = host();
  const wrapper = mount(Host, { global: { plugins: [router, createPinia()] } });
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.mocked(api.getClusterSummary).mockResolvedValue(summary as never);
  vi.mocked(api.getTopics).mockResolvedValue(topics as never);
  vi.mocked(api.getConsumerGroups).mockResolvedValue(groups as never);
  vi.mocked(api.getMetrics).mockResolvedValue(metrics as never);
});

describe("tsOption", () => {
  it("builds a multi-series option with axis tooltip", () => {
    const opt = tsOption([
      { name: "a", data: [[1, 2]], area: true, color: "red" },
      { name: "b", data: [[1, 3]] },
    ]);
    expect(opt.tooltip).toEqual({ trigger: "axis" });
    // grid/legend are intentionally NOT set by the caller — TfoChart injects
    // the standard grid + legend stack (platform chart standard).
    expect(opt.legend).toBeUndefined();
    expect(opt.grid).toBeUndefined();
    expect(Array.isArray(opt.series) ? opt.series.length : 0).toBe(2);
  });

  it("does not set a legend for a single series", () => {
    const opt = tsOption([{ name: "a", data: [] }]);
    expect(opt.legend).toBeUndefined();
  });
});

describe("useKafkaOverview", () => {
  it("loads summary, topics, groups and derived lists", async () => {
    const w = await mountHost();
    // Vue 3 auto-unwraps refs on component instance — access without .value
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["loading"]).toBe(false);
    expect((vm["summary"] as { brokers: number })?.brokers).toBe(9);
    expect((vm["topics"] as unknown[]).length).toBe(2);
    expect((vm["groups"] as unknown[]).length).toBe(2);
    const topTopics = vm["topTopics"] as Array<{ label: string; percent: number }>;
    expect(topTopics[0].label).toBe("t1");
    expect(topTopics[0].percent).toBe(100);
    const topGroupsByLag = vm["topGroupsByLag"] as Array<{ label: string }>;
    expect(topGroupsByLag[0].label).toBe("g1");
    const opt = vm["throughputOption"] as { series?: unknown };
    expect(Array.isArray(opt.series)).toBe(true);
  });

  it("navigates to detail via goDetail and action column render", async () => {
    const push = vi.spyOn(router, "push");
    const w = await mountHost();
    const vm = w.vm as never as ReturnType<typeof useKafkaOverview>;
    vm.goDetail("kafka-prod");
    expect(push).toHaveBeenCalledWith({ name: "QueueKafkaDetail", params: { id: "kafka-prod" } });
    // exercise the action render fn
    const actionCol = (vm.topicColumns as never as { key: string; render?: (r: unknown) => unknown }[]).find(
      (c) => c.key === "actions",
    );
    expect(actionCol?.render).toBeTypeOf("function");
    const vnode = actionCol!.render!(topics[0]);
    const onAction = (vnode as { props: { onAction: () => void } }).props.onAction;
    onAction();
    expect(push).toHaveBeenCalledTimes(2);
  });

  it("handles empty data with zero percent guards", async () => {
    vi.mocked(api.getTopics).mockResolvedValueOnce([] as never);
    vi.mocked(api.getConsumerGroups).mockResolvedValueOnce([] as never);
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown[]>;
    expect(vm["topTopics"]).toEqual([]);
    expect(vm["topGroupsByLag"]).toEqual([]);
  });

  it("recovers from a rejected fetch (error branch)", async () => {
    vi.mocked(api.getClusterSummary).mockRejectedValueOnce(new Error("boom"));
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["summary"]).toBeNull();
    expect(vm["topics"]).toEqual([]);
    expect(vm["loading"]).toBe(false);
  });

  it("reloads when the global time range changes", async () => {
    const { useAppStore } = await import("@/store");
    const w = await mountHost();
    const store = useAppStore();
    vi.mocked(api.getClusterSummary).mockClear();
    store.globalTimeRange = { start: 1, end: 2 };
    await nextTick();
    await flushPromises();
    expect(api.getClusterSummary).toHaveBeenCalled();
  });

  it("starts a refresh timer when interval > 0", async () => {
    vi.useFakeTimers();
    const { useAppStore } = await import("@/store");
    const Host = host();
    const wrapper = mount(Host, { global: { plugins: [router, createPinia()] } });
    const store = useAppStore();
    store.refreshInterval = 1000;
    await nextTick();
    vi.mocked(api.getClusterSummary).mockClear();
    vi.advanceTimersByTime(1000);
    expect(api.getClusterSummary).toHaveBeenCalled();
    wrapper.unmount();
    vi.useRealTimers();
  });
});
