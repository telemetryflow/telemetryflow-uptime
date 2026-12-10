import { describe, it, expect, beforeEach, vi } from "vitest";
import { defineComponent, h } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";

vi.mock("@/config", () => ({
  config: { useMock: false, appTitle: "TF" },
  whiteLabelConfig: { theme: {} },
}));

const mockInstance = {
  id: "confluent-prod",
  name: "confluent-production",
  displayName: "Production Confluent",
  type: "confluent-kafka",
  host: "confluent.internal",
  port: 9092,
  version: "7.6.0",
  status: "healthy",
  brokerCount: 5,
  replicationFactor: 3,
  lastSeenAt: "2026-01-01T00:00:00Z",
  tags: {},
};

const mockTopics = [
  { name: "orders.events", partitions: 12, replicationFactor: 3, messagesPerSec: 8420, sizeBytes: 4_000_000, consumerLag: 320 },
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
import InstanceDetailView from "../confluent-kafka/InstanceDetailView.vue";

const TfoDataTableStub = defineComponent({
  name: "TfoDataTable",
  props: { data: { type: Array, default: () => [] } },
  setup(props) {
    return () =>
      h(
        "div",
        { class: "stub-data-table" },
        (props.data as Record<string, unknown>[]).map((r, i) =>
          h("div", { key: i }, Object.values(r).filter((v) => typeof v === "string" || typeof v === "number").join(" ")),
        ),
      );
  },
});

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    { path: "/", name: "QueueConfluentKafkaOverview", component: { template: "<div/>" } },
    { path: "/confluent/:id", name: "QueueConfluentKafkaDetail", component: InstanceDetailView },
  ],
});

beforeEach(() => {
  setActivePinia(createPinia());
  vi.mocked(api.getInstance).mockResolvedValue(mockInstance as never);
  vi.mocked(api.getTopics).mockResolvedValue(mockTopics as never);
  vi.mocked(api.getMetrics).mockResolvedValue(mockMetrics as never);
  vi.mocked(api.buildInstanceEvents).mockReturnValue([
    { type: "success", message: "Cluster healthy", timestamp: mockInstance.lastSeenAt },
  ]);
});

async function mountView() {
  await router.push({ name: "QueueConfluentKafkaDetail", params: { id: "confluent-prod" } });
  await router.isReady();
  const wrapper = mount(InstanceDetailView, {
    global: {
      plugins: [router, createPinia()],
      stubs: {
        TfoDataTable: TfoDataTableStub,
        TfoChartPanel: true,
        TfoHealthDonut: true,
        TfoEvents: true,
        TfoRawJson: true,
        TfoKeyValueGrid: true,
        Teleport: true,
      },
    },
  });
  await flushPromises();
  return wrapper;
}

describe("InstanceDetailView (Confluent)", () => {
  it("renders page container", async () => {
    const w = await mountView();
    expect(w.find(".page").exists()).toBe(true);
  });

  it("shows instance displayName in the header", async () => {
    const w = await mountView();
    expect(w.html()).toContain("Production Confluent");
  });

  it("does not render spinner after loading", async () => {
    const w = await mountView();
    expect(w.findComponent({ name: "TfoSpinner" }).exists()).toBe(false);
  });

  it("renders detail meta component", async () => {
    const w = await mountView();
    expect(w.findComponent({ name: "ConfluentDetailMeta" }).exists()).toBe(true);
  });

  it("renders detail charts component", async () => {
    const w = await mountView();
    expect(w.findComponent({ name: "ConfluentDetailCharts" }).exists()).toBe(true);
  });

  it("renders detail tables with topic rows", async () => {
    const w = await mountView();
    // TfoDataTableStub renders topic name text
    expect(w.text()).toContain("orders.events");
  });

  it("renders detail events component", async () => {
    const w = await mountView();
    expect(w.findComponent({ name: "ConfluentDetailEvents" }).exists()).toBe(true);
  });

  it("shows spinner while loading", async () => {
    vi.mocked(api.getInstance).mockImplementationOnce(() => new Promise(() => {}));
    await router.push({ name: "QueueConfluentKafkaDetail", params: { id: "confluent-prod" } });
    await router.isReady();
    const wrapper = mount(InstanceDetailView, {
      global: {
        plugins: [router, createPinia()],
        stubs: { TfoDataTable: TfoDataTableStub, TfoChartPanel: true, TfoEvents: true, TfoRawJson: true, TfoKeyValueGrid: true, Teleport: true },
      },
    });
    expect(wrapper.findComponent({ name: "TfoSpinner" }).exists()).toBe(true);
  });

  it("shows status badge for the instance", async () => {
    const w = await mountView();
    expect(w.html()).toContain("healthy");
  });
});
