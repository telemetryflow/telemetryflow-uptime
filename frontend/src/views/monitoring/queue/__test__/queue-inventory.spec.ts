import { describe, it, expect, beforeEach, vi } from "vitest";
import { defineComponent, nextTick } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import { setActivePinia, createPinia } from "pinia";

vi.mock("@/config", () => ({ config: { useMock: false, appTitle: "TF" } }));

vi.mock("@/api/queue-inventory", () => ({
  listQueueInstances: vi.fn(),
  getQueueInventoryStats: vi.fn(),
}));

vi.mock("@/api/queueing-monitoring", () => ({
  listQueueInstances: vi.fn(),
  getQueueInstance: vi.fn(),
}));

import * as inventoryApi from "@/api/queue-inventory";
import { useInventory } from "../inventory/useInventory";

const mockStats = {
  total: 4,
  healthy: 2,
  degraded: 1,
  unreachable: 1,
  unknown: 0,
  byType: { kafka: 2, rabbitmq: 2 },
  brokers: 10,
  partitions: 240,
  messagesPerSec: 45000,
  consumerLag: 8500,
};

const mockInstances = [
  { id: "kafka-1", name: "kafka-production", type: "kafka", host: "kafka-1.internal", port: 9092, status: "healthy" },
  { id: "kafka-2", name: "kafka-staging", type: "kafka", host: "kafka-2.internal", port: 9092, status: "degraded" },
  { id: "rmq-1", name: "rabbitmq-prod", type: "rabbitmq", host: "rmq.internal", port: 5672, status: "healthy" },
  { id: "rmq-2", name: "rabbitmq-dr", type: "rabbitmq", host: "rmq-dr.internal", port: 5672, status: "unreachable" },
];

const mockListResult = {
  instances: mockInstances,
  total: 4,
  page: 1,
  pageSize: 500,
  totalPages: 1,
};

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: "/", name: "QueueInventory", component: { template: "<div/>" } },
    { path: "/kafka/:id", name: "QueueKafkaDetail", component: { template: "<div/>" } },
    { path: "/confluent/:id", name: "QueueConfluentKafkaDetail", component: { template: "<div/>" } },
    { path: "/rabbitmq/:id", name: "QueueRabbitmqDetail", component: { template: "<div/>" } },
  ],
});

function makeHost() {
  return defineComponent({
    setup() {
      return useInventory();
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
  vi.mocked(inventoryApi.listQueueInstances).mockResolvedValue(mockListResult as never);
  vi.mocked(inventoryApi.getQueueInventoryStats).mockResolvedValue(mockStats as never);
});

describe("useInventory", () => {
  it("loads instances and stats on mount", async () => {
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["loading"]).toBe(false);
    expect((vm["instances"] as unknown[]).length).toBe(4);
    expect((vm["stats"] as typeof mockStats)?.total).toBe(4);
    expect((vm["stats"] as typeof mockStats)?.healthy).toBe(2);
  });

  it("degradedInstances returns only degraded+unreachable rows", async () => {
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown[]>;
    expect((vm["degradedInstances"] as unknown[]).length).toBe(2);
    expect(vm["hasDegraded"]).toBe(true);
  });

  it("goToDetail navigates using DETAIL_ROUTES map", async () => {
    const push = vi.spyOn(router, "push");
    const w = await mountHost();
    const vm = w.vm as never as { goToDetail: (row: unknown) => void };
    vm.goToDetail(mockInstances[0]);
    expect(push).toHaveBeenCalledWith({ name: "QueueKafkaDetail", params: { id: "kafka-1" } });
    vm.goToDetail(mockInstances[2]);
    expect(push).toHaveBeenCalledWith({ name: "QueueRabbitmqDetail", params: { id: "rmq-1" } });
  });

  it("onAction 'view' calls goToDetail", async () => {
    const push = vi.spyOn(router, "push");
    const w = await mountHost();
    const vm = w.vm as never as { onAction: (key: string, row: unknown) => void };
    vm.onAction("view", mockInstances[0]);
    expect(push).toHaveBeenCalledWith({ name: "QueueKafkaDetail", params: { id: "kafka-1" } });
  });

  it("handles empty data gracefully", async () => {
    vi.mocked(inventoryApi.listQueueInstances).mockResolvedValueOnce({
      instances: [],
      total: 0,
      page: 1,
      pageSize: 500,
      totalPages: 0,
    });
    vi.mocked(inventoryApi.getQueueInventoryStats).mockResolvedValueOnce({
      total: 0, healthy: 0, degraded: 0, unreachable: 0, unknown: 0,
      byType: {}, brokers: 0, partitions: 0, messagesPerSec: 0, consumerLag: 0,
    });
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["instances"]).toEqual([]);
    expect(vm["degradedInstances"]).toEqual([]);
    expect(vm["hasDegraded"]).toBe(false);
  });

  it("recovers from rejected fetch", async () => {
    vi.mocked(inventoryApi.listQueueInstances).mockRejectedValueOnce(new Error("network error"));
    const w = await mountHost();
    const vm = w.vm as never as Record<string, unknown>;
    expect(vm["instances"]).toEqual([]);
    expect(vm["stats"]).toBeNull();
    expect(vm["loading"]).toBe(false);
  });

  it("starts refresh timer when refreshInterval > 0", async () => {
    vi.useFakeTimers();
    const { useAppStore } = await import("@/store");
    const wrapper = mount(makeHost(), { global: { plugins: [router, createPinia()] } });
    const store = useAppStore();
    store.refreshInterval = 5000;
    await nextTick();
    vi.mocked(inventoryApi.listQueueInstances).mockClear();
    vi.advanceTimersByTime(5000);
    expect(inventoryApi.listQueueInstances).toHaveBeenCalled();
    wrapper.unmount();
    vi.useRealTimers();
  });
});
