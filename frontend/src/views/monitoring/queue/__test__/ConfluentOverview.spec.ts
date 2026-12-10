import { describe, it, expect, beforeEach, vi } from "vitest";
import { defineComponent, h } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";

vi.mock("@/config", () => ({
  config: { useMock: false, appTitle: "TF" },
  whiteLabelConfig: { theme: {} },
}));

vi.mock("@/api/queue-confluent-kafka", () => ({
  getClusterSummary: vi.fn(),
  getTopics: vi.fn(),
  getConsumerGroups: vi.fn(),
  getMetrics: vi.fn(),
}));

import * as api from "@/api/queue-confluent-kafka";
import OverviewView from "../confluent-kafka/OverviewView.vue";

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

beforeEach(() => {
  setActivePinia(createPinia());
  vi.mocked(api.getClusterSummary).mockResolvedValue(mockSummary as never);
  vi.mocked(api.getTopics).mockResolvedValue(mockTopics as never);
  vi.mocked(api.getConsumerGroups).mockResolvedValue(mockGroups as never);
  vi.mocked(api.getMetrics).mockResolvedValue(mockMetrics as never);
});

async function mountView() {
  const wrapper = mount(OverviewView, {
    global: {
      plugins: [router, createPinia()],
      stubs: {
        TfoDataTable: TfoDataTableStub,
        TfoChartPanel: true,
        TfoHealthDonut: true,
        TfoTopListCard: true,
        Teleport: true,
      },
    },
  });
  await flushPromises();
  return wrapper;
}

describe("OverviewView (Confluent)", () => {
  it("renders without crashing and shows page container", async () => {
    const w = await mountView();
    expect(w.find(".page").exists()).toBe(true);
  });

  it("renders the page header with Confluent title", async () => {
    const w = await mountView();
    expect(w.html()).toContain("Confluent");
  });

  it("renders stat panels section after loading", async () => {
    const w = await mountView();
    // ConfluentStatPanels should be rendered (not spinner)
    expect(w.findComponent({ name: "TfoSpinner" }).exists()).toBe(false);
  });

  it("shows topics in the data table stub", async () => {
    const w = await mountView();
    const text = w.text();
    expect(text).toContain("orders.events");
  });

  it("shows consumer groups in the data table stub", async () => {
    const w = await mountView();
    const text = w.text();
    expect(text).toContain("order-processor");
  });

  it("renders ConfluentTables section component", async () => {
    const w = await mountView();
    expect(w.findComponent({ name: "ConfluentTables" }).exists()).toBe(true);
  });

  it("renders ConfluentStatPanels section component", async () => {
    const w = await mountView();
    expect(w.findComponent({ name: "ConfluentStatPanels" }).exists()).toBe(true);
  });

  it("shows spinner while loading (before data resolves)", async () => {
    vi.mocked(api.getClusterSummary).mockImplementationOnce(
      () => new Promise(() => {}), // never resolves
    );
    const wrapper = mount(OverviewView, {
      global: {
        plugins: [router, createPinia()],
        stubs: { TfoDataTable: TfoDataTableStub, TfoChartPanel: true, TfoHealthDonut: true, TfoTopListCard: true, Teleport: true },
      },
    });
    expect(wrapper.findComponent({ name: "TfoSpinner" }).exists()).toBe(true);
  });
});
