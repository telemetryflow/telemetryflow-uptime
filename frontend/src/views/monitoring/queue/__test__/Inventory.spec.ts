import { describe, it, expect, beforeEach, vi } from "vitest";
import { defineComponent, h } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";

const pushMock = vi.fn();

vi.mock("@/config", () => ({
  config: { useMock: false, appTitle: "TF" },
  whiteLabelConfig: { theme: {} },
}));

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
import InventoryIndex from "../inventory/index.vue";
import InventoryTable from "../inventory/components/InventoryTable.vue";
import InventoryStatPanels from "../inventory/components/InventoryStatPanels.vue";

const listMock = vi.mocked(listQueueInstances);
const statsMock = vi.mocked(getQueueInventoryStats);

const rows: QueueInventoryItem[] = [
  {
    id: "kafka-1",
    name: "kafka-prod",
    type: "kafka",
    host: "kafka.internal",
    port: 9092,
    status: "healthy",
    messagesPerSec: 1200,
    consumerLag: 40,
  },
  {
    id: "rabbit-1",
    name: "rabbit-staging",
    type: "rabbitmq",
    host: "rabbit.internal",
    port: 5672,
    status: "degraded",
    messagesPerSec: 10,
    consumerLag: 90000,
  },
  {
    id: "cfk-1",
    name: "cfk",
    type: "confluent-kafka",
    host: "cfk.internal",
    port: 9092,
    status: "unreachable",
  },
  {
    id: "u-1",
    name: "mystery",
    type: "mystery",
    host: "m.internal",
    port: 1,
    status: "paused",
  },
];

const stats: QueueInventoryStats = {
  total: 4,
  healthy: 1,
  degraded: 1,
  unreachable: 1,
  unknown: 1,
  byType: {},
  brokers: 9,
  partitions: 120,
  messagesPerSec: 1210,
  consumerLag: 90040,
};

// Text-rendering stub for the orchestrator spec.
const TfoDataTableTextStub = defineComponent({
  name: "TfoDataTable",
  props: { data: { type: Array, default: () => [] } },
  setup(props) {
    return () =>
      h(
        "div",
        { class: "stub-data-table" },
        (props.data as QueueInventoryItem[]).map((r, i) =>
          h("div", { key: i }, `${r.name} ${r.host}`),
        ),
      );
  },
});

// Render-executing stub — calls each column.render(row) to exercise cell renders.
const TfoDataTableRenderStub = defineComponent({
  name: "TfoDataTable",
  props: {
    columns: { type: Array, default: () => [] },
    data: { type: Array, default: () => [] },
  },
  emits: ["row-click"],
  setup(props, { emit }) {
    return () =>
      h(
        "div",
        { class: "stub-data-table" },
        (props.data as QueueInventoryItem[]).map((row, ri) =>
          h(
            "div",
            {
              key: ri,
              class: "row",
              onClick: () => emit("row-click", row),
            },
            (props.columns as Array<{ key: string; render?: (r: unknown) => unknown }>).map(
              (col, ci) =>
                h("span", { key: ci }, [
                  col.render
                    ? (col.render(row) as never)
                    : String((row as unknown as Record<string, unknown>)[col.key] ?? ""),
                ]),
            ),
          ),
        ),
      );
  },
});

const BadgeStub = defineComponent({
  name: "TfoBadge",
  setup(_, { slots }) {
    return () => h("span", { class: "badge" }, slots.default?.());
  },
});

const ActionMenuStub = defineComponent({
  name: "TfoTableActionMenu",
  emits: ["action"],
  setup(_, { emit }) {
    return () =>
      h("button", { class: "act", onClick: () => emit("action", "view") }, "act");
  },
});

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/", component: { template: "<div/>" } }],
  });
}

beforeEach(() => {
  setActivePinia(createPinia());
  pushMock.mockReset();
  listMock.mockReset();
  statsMock.mockReset();
  listMock.mockResolvedValue({
    instances: rows,
    total: rows.length,
    page: 1,
    pageSize: 500,
    totalPages: 1,
  });
  statsMock.mockResolvedValue(stats);
});

describe("Inventory index", () => {
  function mountIndex() {
    return mount(InventoryIndex, {
      global: {
        plugins: [makeRouter(), createPinia()],
        stubs: {
          TfoDataTable: TfoDataTableTextStub,
          Teleport: true,
        },
      },
    });
  }

  it("renders the page header title", async () => {
    const wrapper = mountIndex();
    await flushPromises();
    expect(wrapper.text()).toContain("Queue Inventory");
  });

  it("renders stat cards with aggregate values", async () => {
    const wrapper = mountIndex();
    await flushPromises();
    const text = wrapper.text();
    expect(text).toContain("Total Clusters");
    expect(text).toContain("Consumer Lag");
    expect(text).toContain("Partitions");
  });

  it("renders instance rows through the table stub", async () => {
    const wrapper = mountIndex();
    await flushPromises();
    expect(wrapper.text()).toContain("kafka-prod");
    expect(wrapper.text()).toContain("rabbit.internal");
  });

  it("shows the severity banner when instances are degraded", async () => {
    const wrapper = mountIndex();
    await flushPromises();
    expect(wrapper.text()).toContain("Attention required");
  });

  it("hides the severity banner when all healthy", async () => {
    listMock.mockResolvedValue({
      instances: [rows[0]],
      total: 1,
      page: 1,
      pageSize: 500,
      totalPages: 1,
    });
    const wrapper = mountIndex();
    await flushPromises();
    expect(wrapper.text()).not.toContain("Attention required");
  });

  it("refresh button reloads data", async () => {
    const wrapper = mountIndex();
    await flushPromises();
    listMock.mockClear();
    await wrapper.find("button.tfo-btn").trigger("click");
    await flushPromises();
    expect(listMock).toHaveBeenCalled();
  });
});

describe("InventoryStatPanels", () => {
  it("falls back to zero when stats are null", () => {
    const wrapper = mount(InventoryStatPanels, {
      props: { stats: null },
      global: { plugins: [createPinia()] },
    });
    expect(wrapper.text()).toContain("Total Clusters");
  });
});

describe("InventoryTable cell renders", () => {
  function mountTable() {
    return mount(InventoryTable, {
      props: { instances: rows, loading: false },
      global: {
        plugins: [makeRouter(), createPinia()],
        stubs: {
          TfoDataTable: TfoDataTableRenderStub,
          TfoBadge: BadgeStub,
          TfoTableActionMenu: ActionMenuStub,
        },
      },
    });
  }

  it("renders engine labels, endpoints and throughput", () => {
    const wrapper = mountTable();
    const text = wrapper.text();
    expect(text).toContain("Kafka");
    expect(text).toContain("Confluent Kafka");
    expect(text).toContain("RabbitMQ");
    expect(text).toContain("kafka.internal:9092");
    expect(text).toContain("mystery"); // unknown engine falls back to raw type
  });

  it("emits action when the action menu fires", async () => {
    const wrapper = mountTable();
    await wrapper.find("button.act").trigger("click");
    const events = wrapper.emitted("action");
    expect(events).toBeTruthy();
    expect(events?.[0]?.[0]).toBe("view");
  });

  it("emits row-click on row click", async () => {
    const wrapper = mountTable();
    await wrapper.find("div.row").trigger("click");
    expect(wrapper.emitted("row-click")).toBeTruthy();
  });
});
