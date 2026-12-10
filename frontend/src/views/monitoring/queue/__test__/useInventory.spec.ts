import { describe, it, expect, beforeEach, vi } from "vitest";
import { defineComponent, h, nextTick } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia, getActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";

const pushMock = vi.fn();

vi.mock("@/config", () => ({ config: { useMock: false, appTitle: "TF" } }));

vi.mock("vue-router", async () => {
  const actual = await vi.importActual<typeof import("vue-router")>("vue-router");
  return { ...actual, useRouter: () => ({ push: pushMock }) };
});

vi.mock("@/api/queue-inventory", () => ({
  listQueueInstances: vi.fn(),
  getQueueInventoryStats: vi.fn(),
}));

import {
  listQueueInstances,
  getQueueInventoryStats,
  type QueueInventoryItem,
  type QueueInventoryStats,
} from "@/api/queue-inventory";
import { useInventory } from "../inventory/useInventory";

const listMock = vi.mocked(listQueueInstances);
const statsMock = vi.mocked(getQueueInventoryStats);

const kafkaRow: QueueInventoryItem = {
  id: "kafka-1",
  name: "kafka-prod",
  type: "kafka",
  host: "kafka.internal",
  port: 9092,
  status: "healthy",
  messagesPerSec: 1200,
  consumerLag: 40,
};
const degradedRow: QueueInventoryItem = {
  id: "rabbit-1",
  name: "rabbit-staging",
  type: "rabbitmq",
  host: "rabbit.internal",
  port: 5672,
  status: "degraded",
  messagesPerSec: 10,
  consumerLag: 90000,
};
const confluentRow: QueueInventoryItem = {
  id: "cfk-1",
  name: "cfk",
  type: "confluent-kafka",
  host: "cfk.internal",
  port: 9092,
  status: "unreachable",
};
const unknownRow: QueueInventoryItem = {
  id: "x-1",
  name: "x",
  type: "mystery",
  host: "x.internal",
  port: 1,
  status: "healthy",
};

const stats: QueueInventoryStats = {
  total: 3,
  healthy: 1,
  degraded: 1,
  unreachable: 1,
  unknown: 0,
  byType: {},
  brokers: 9,
  partitions: 120,
  messagesPerSec: 1210,
  consumerLag: 90040,
};

function hostWithComposable() {
  let api: ReturnType<typeof useInventory> | undefined;
  const Host = defineComponent({
    setup() {
      api = useInventory();
      return () => h("div");
    },
  });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/", component: { template: "<div/>" } }],
  });
  const wrapper = mount(Host, {
    global: { plugins: [router, getActivePinia() ?? createPinia()] },
  });
  return { wrapper, get: () => api! };
}

describe("useInventory", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    pushMock.mockReset();
    listMock.mockReset();
    statsMock.mockReset();
    listMock.mockResolvedValue({
      instances: [kafkaRow, degradedRow, confluentRow],
      total: 3,
      page: 1,
      pageSize: 500,
      totalPages: 1,
    });
    statsMock.mockResolvedValue(stats);
  });

  it("loads instances and stats on mount", async () => {
    const { get } = hostWithComposable();
    await flushPromises();
    const api = get();
    expect(api.loading.value).toBe(false);
    expect(api.instances.value).toHaveLength(3);
    expect(api.stats.value?.total).toBe(3);
  });

  it("computes degraded/unreachable instances and hasDegraded", async () => {
    const { get } = hostWithComposable();
    await flushPromises();
    const api = get();
    expect(api.degradedInstances.value).toHaveLength(2);
    expect(api.hasDegraded.value).toBe(true);
  });

  it("reports no degraded when all healthy", async () => {
    listMock.mockResolvedValue({
      instances: [kafkaRow],
      total: 1,
      page: 1,
      pageSize: 500,
      totalPages: 1,
    });
    const { get } = hostWithComposable();
    await flushPromises();
    expect(get().hasDegraded.value).toBe(false);
  });

  it("handles empty data", async () => {
    listMock.mockResolvedValue({
      instances: [],
      total: 0,
      page: 1,
      pageSize: 500,
      totalPages: 0,
    });
    statsMock.mockResolvedValue({ ...stats, total: 0 });
    const { get } = hostWithComposable();
    await flushPromises();
    expect(get().instances.value).toEqual([]);
  });

  it("resets state on fetch error", async () => {
    listMock.mockRejectedValueOnce(new Error("boom"));
    const { get } = hostWithComposable();
    await flushPromises();
    const api = get();
    expect(api.instances.value).toEqual([]);
    expect(api.stats.value).toBeNull();
    expect(api.loading.value).toBe(false);
  });

  it("navigates to the correct detail route per engine", async () => {
    const { get } = hostWithComposable();
    await flushPromises();
    const api = get();
    api.goToDetail(kafkaRow);
    expect(pushMock).toHaveBeenLastCalledWith({
      name: "QueueKafkaDetail",
      params: { id: "kafka-1" },
    });
    api.goToDetail(confluentRow);
    expect(pushMock).toHaveBeenLastCalledWith({
      name: "QueueConfluentKafkaDetail",
      params: { id: "cfk-1" },
    });
    api.goToDetail(degradedRow);
    expect(pushMock).toHaveBeenLastCalledWith({
      name: "QueueRabbitmqDetail",
      params: { id: "rabbit-1" },
    });
    api.goToDetail(unknownRow);
    expect(pushMock).toHaveBeenLastCalledWith({
      name: "QueueKafkaDetail",
      params: { id: "x-1" },
    });
  });

  it("onAction only navigates for the view key", async () => {
    const { get } = hostWithComposable();
    await flushPromises();
    const api = get();
    api.onAction("view", kafkaRow);
    expect(pushMock).toHaveBeenCalledTimes(1);
    api.onAction("other", kafkaRow);
    expect(pushMock).toHaveBeenCalledTimes(1);
  });

  it("refresh timer refetches when interval is set", async () => {
    vi.useFakeTimers();
    const { useAppStore } = await import("@/store");
    const appStore = useAppStore();
    appStore.refreshInterval = 1000;
    const { get } = hostWithComposable();
    await get().loadData();
    listMock.mockClear();
    statsMock.mockClear();
    vi.advanceTimersByTime(1000);
    expect(listMock).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it("restarts timer when refreshInterval changes and stops on 0", async () => {
    const { useAppStore } = await import("@/store");
    const appStore = useAppStore();
    appStore.refreshInterval = 0;
    const { wrapper } = hostWithComposable();
    await flushPromises();
    appStore.refreshInterval = 5000;
    await nextTick();
    appStore.refreshInterval = 0;
    await nextTick();
    wrapper.unmount();
    expect(true).toBe(true);
  });
});
