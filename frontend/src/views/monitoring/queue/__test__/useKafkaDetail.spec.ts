import { describe, it, expect, beforeEach, vi } from "vitest";
import { defineComponent } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import { setActivePinia, createPinia } from "pinia";

vi.mock("@/config", () => ({ config: { useMock: false, appTitle: "TF" } }));

const instance = {
  id: "kafka-prod",
  name: "kafka-production",
  displayName: "Production Kafka",
  type: "kafka",
  host: "kafka.internal",
  port: 9092,
  version: "3.7.0",
  status: "healthy",
  brokerCount: 3,
  replicationFactor: 3,
  lastSeenAt: "2026-01-01T00:00:00Z",
  tags: {},
};
const topics = [
  { name: "t1", partitions: 6, replicationFactor: 3, messagesPerSec: 9000, sizeBytes: 100, consumerLag: 10 },
];
const events = [{ type: "info", title: "e1" }];
const metrics = {
  messages_in_per_sec: [{ timestamp: "2026-01-01T00:00:00Z", metric_name: "m", avg: 1, min: 0, max: 2 }],
  consumer_lag: [{ timestamp: "2026-01-01T00:00:00Z", metric_name: "m", avg: 5, min: 0, max: 6 }],
  request_latency_ms: [{ timestamp: "2026-01-01T00:00:00Z", metric_name: "m", avg: 3, min: 0, max: 4 }],
};

vi.mock("@/api/queue-kafka", () => ({
  getInstance: vi.fn(),
  getMetrics: vi.fn(),
  getTopics: vi.fn(),
  getInstanceEvents: vi.fn(),
}));

import * as api from "@/api/queue-kafka";
import { useKafkaDetail, statusVariant } from "../kafka/useKafkaDetail";

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: "/", name: "QueueKafkaOverview", component: { template: "<div/>" } },
    { path: "/k/:id", name: "QueueKafkaDetail", component: { template: "<div/>" } },
  ],
});

async function mountHost() {
  await router.push({ name: "QueueKafkaDetail", params: { id: "kafka-prod" } });
  await router.isReady();
  const Host = defineComponent({ setup: () => useKafkaDetail(), template: "<div/>" });
  const wrapper = mount(Host, { global: { plugins: [router, createPinia()] } });
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.mocked(api.getInstance).mockResolvedValue(instance as never);
  vi.mocked(api.getTopics).mockResolvedValue(topics as never);
  vi.mocked(api.getInstanceEvents).mockResolvedValue(events as never);
  vi.mocked(api.getMetrics).mockResolvedValue(metrics as never);
});

describe("statusVariant", () => {
  it("maps statuses", () => {
    expect(statusVariant("healthy")).toBe("success");
    expect(statusVariant("degraded")).toBe("warning");
    expect(statusVariant("unreachable")).toBe("error");
    expect(statusVariant(undefined)).toBe("default");
  });
});

describe("useKafkaDetail", () => {
  it("loads instance, topics, events and chart options", async () => {
    const w = await mountHost();
    // Vue 3 auto-unwraps refs on component instance — access without .value
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["loading"]).toBe(false);
    expect((vm["instance"] as { host: string })?.host).toBe("kafka.internal");
    expect((vm["topics"] as unknown[]).length).toBe(1);
    expect((vm["events"] as unknown[]).length).toBe(1);
    const metaItems = vm["metaItems"] as Array<{ label: string; value: string }>;
    expect(metaItems.find((i) => i.label === "Host")?.value).toBe("kafka.internal");
    expect(Array.isArray((vm["throughputOption"] as { series?: unknown }).series)).toBe(true);
    expect(Array.isArray((vm["lagOption"] as { series?: unknown }).series)).toBe(true);
    expect(Array.isArray((vm["latencyOption"] as { series?: unknown }).series)).toBe(true);
  });

  it("renders em-dash metadata when instance is null (error path)", async () => {
    vi.mocked(api.getInstance).mockRejectedValueOnce(new Error("x"));
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["instance"]).toBeNull();
    const metaItems = vm["metaItems"] as Array<{ label: string; value: string }>;
    expect(metaItems.find((i) => i.label === "Host")?.value).toBe("—");
  });

  it("goBack pushes to overview route", async () => {
    const push = vi.spyOn(router, "push");
    const w = await mountHost();
    const vm = w.vm as never as ReturnType<typeof useKafkaDetail>;
    vm.goBack();
    expect(push).toHaveBeenCalledWith({ name: "QueueKafkaOverview" });
  });

  it("exposes an action column render fn", async () => {
    const w = await mountHost();
    const vm = w.vm as never as ReturnType<typeof useKafkaDetail>;
    const actionCol = (vm.topicColumns as never as { key: string; render?: (r: unknown) => unknown }[]).find(
      (c) => c.key === "actions",
    );
    const vnode = actionCol!.render!(topics[0]);
    expect((vnode as { props: { onAction: () => void } }).props.onAction).toBeTypeOf("function");
    (vnode as { props: { onAction: () => void } }).props.onAction();
  });
});
