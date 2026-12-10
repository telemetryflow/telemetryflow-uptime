import { describe, it, expect, beforeEach, vi } from "vitest";
import { defineComponent } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import { setActivePinia, createPinia } from "pinia";

vi.mock("@/config", () => ({ config: { useMock: false, appTitle: "TF" } }));

const mockInstance = {
  id: "confluent-prod",
  name: "confluent-production",
  displayName: "Production Confluent",
  type: "confluent-kafka",
  host: "confluent.internal",
  port: 9092,
  version: "7.6.0",
  status: "healthy" as const,
  brokerCount: 5,
  replicationFactor: 3,
  lastSeenAt: "2026-01-01T00:00:00Z",
  tags: {},
};

const mockTopics = [
  { name: "orders.events", partitions: 12, replicationFactor: 3, messagesPerSec: 8420, sizeBytes: 100_000, consumerLag: 320 },
];

const mockMetrics = {
  messages_in_per_sec: [{ timestamp: "2026-01-01T00:00:00Z", metric_name: "m", avg: 1000, min: 0, max: 2000 }],
  consumer_lag: [{ timestamp: "2026-01-01T00:00:00Z", metric_name: "m", avg: 5, min: 0, max: 6 }],
  request_latency_ms: [{ timestamp: "2026-01-01T00:00:00Z", metric_name: "m", avg: 3, min: 0, max: 4 }],
};

vi.mock("@/api/queue-confluent-kafka", () => ({
  getInstance: vi.fn(),
  getMetrics: vi.fn(),
  getTopics: vi.fn(),
  buildInstanceEvents: vi.fn(),
  getClusterSummary: vi.fn(),
  getConsumerGroups: vi.fn(),
}));

import * as api from "@/api/queue-confluent-kafka";
import { useConfluentDetail } from "../confluent-kafka/useConfluentDetail";

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: "/", name: "QueueConfluentKafkaOverview", component: { template: "<div/>" } },
    { path: "/confluent/:id", name: "QueueConfluentKafkaDetail", component: { template: "<div/>" } },
  ],
});

async function mountHost() {
  await router.push({ name: "QueueConfluentKafkaDetail", params: { id: "confluent-prod" } });
  await router.isReady();
  const Host = defineComponent({ setup: () => useConfluentDetail(), template: "<div/>" });
  const wrapper = mount(Host, { global: { plugins: [router, createPinia()] } });
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.mocked(api.getInstance).mockResolvedValue(mockInstance as never);
  vi.mocked(api.getTopics).mockResolvedValue(mockTopics as never);
  vi.mocked(api.getMetrics).mockResolvedValue(mockMetrics as never);
  vi.mocked(api.buildInstanceEvents).mockReturnValue([
    { type: "success", message: "Cluster healthy", timestamp: mockInstance.lastSeenAt },
  ]);
});

describe("useConfluentDetail", () => {
  it("loads instance, topics, and chart series on mount", async () => {
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["loading"]).toBe(false);
    expect((vm["instance"] as { host: string })?.host).toBe("confluent.internal");
    expect((vm["topics"] as unknown[]).length).toBe(1);
    expect(Array.isArray((vm["throughputOption"] as { series?: unknown }).series)).toBe(true);
    expect(Array.isArray((vm["lagOption"] as { series?: unknown }).series)).toBe(true);
    expect(Array.isArray((vm["latencyOption"] as { series?: unknown }).series)).toBe(true);
  });

  it("statusVariant returns success for healthy instance", async () => {
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["statusVariant"]).toBe("success");
  });

  it("statusVariant returns warning for degraded instance", async () => {
    vi.mocked(api.getInstance).mockResolvedValueOnce({ ...mockInstance, status: "degraded" } as never);
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["statusVariant"]).toBe("warning");
  });

  it("statusVariant returns error for unreachable instance", async () => {
    vi.mocked(api.getInstance).mockResolvedValueOnce({ ...mockInstance, status: "unreachable" } as never);
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["statusVariant"]).toBe("error");
  });

  it("metaItems includes Host and Port entries", async () => {
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    const items = vm["metaItems"] as Array<{ label: string; value: string | number }>;
    expect(items.find((i) => i.label === "Host")?.value).toBe("confluent.internal");
    expect(items.find((i) => i.label === "Port")?.value).toBe(9092);
  });

  it("metaItems shows em-dash when instance is null (error branch)", async () => {
    vi.mocked(api.getInstance).mockRejectedValueOnce(new Error("not found"));
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["instance"]).toBeNull();
    const items = vm["metaItems"] as Array<{ label: string; value: string }>;
    expect(items.find((i) => i.label === "Host")?.value).toBe("—");
  });

  it("recovers from fetch error — loading=false and empty topics", async () => {
    vi.mocked(api.getInstance).mockRejectedValueOnce(new Error("boom"));
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["loading"]).toBe(false);
    expect(vm["topics"]).toEqual([]);
  });

  it("goBack pushes to QueueConfluentKafkaOverview", async () => {
    const push = vi.spyOn(router, "push");
    const w = await mountHost();
    const vm = w.vm as never as ReturnType<typeof useConfluentDetail>;
    vm.goBack();
    expect(push).toHaveBeenCalledWith({ name: "QueueConfluentKafkaOverview" });
  });

  it("events are derived from buildInstanceEvents", async () => {
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    const events = vm["events"] as Array<{ message: string }>;
    expect(events.length).toBeGreaterThan(0);
    expect(events[0].message).toBe("Cluster healthy");
  });
});
