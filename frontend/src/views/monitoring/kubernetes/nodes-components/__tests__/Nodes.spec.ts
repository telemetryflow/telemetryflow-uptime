/**
 * Kubernetes Nodes Page — component-level tests
 */

import { mount, flushPromises } from "@vue/test-utils";
import { describe, it, expect, vi } from "vitest";
import { createTestingPinia } from "@pinia/testing";
import NodesPage from "../../nodes.vue";

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ params: {} }),
}));

vi.mock("@/api/kubernetes", () => ({
  kubernetesApi: {
    getNodeLogs: vi.fn().mockResolvedValue({ data: { lines: [] } }),
    getNodeDetails: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

vi.mock("@/composables/useResourceEvents", () => ({
  useResourceEvents: () => ({
    events: { value: [] },
    loading: { value: false },
    fetchEvents: vi.fn(),
  }),
}));

vi.mock("../../nodes-components", () => ({
  OverviewSection: { template: "<div data-testid='node-overview'/>" },
  ResourcesSection: { template: "<div data-testid='node-resources'/>" },
  ConditionsSection: { template: "<div data-testid='node-conditions'/>" },
}));

vi.mock("@/components/kubernetes", () => ({
  NodeDescribeDrawer: { template: "<div/>" },
}));

const globalStubs = {
  TfoCard: true,
  TfoDataTable: true,
  TfoStatCard: true,
  TfoEmptyState: true,
  TfoSpinner: true,
  TfoPageHeader: true,
  TfoBadge: true,
  TfoIcon: true,
  TfoChartPanel: true,
  TfoTableActionMenu: true,
  TfoTableActions: true,
  TfoFilterSection: true,
  TfoSparkline: true,
  RegistryGraphPanel: true,
  ResourceEventsSection: true,
  NodeDescribeDrawer: true,
  NTag: true,
  NButton: true,
  NButtonGroup: true,
  NTooltip: true,
  NCollapse: true,
  NCollapseItem: true,
  NTimeline: true,
  NTimelineItem: true,
  NInput: true,
  NSpin: true,
  NEmpty: true,
};

function mountPage() {
  return mount(NodesPage, {
    global: {
      stubs: globalStubs,
      plugins: [
        createTestingPinia({
          createSpy: vi.fn,
          initialState: {
            kubernetes: {
              selectedProvider: "",
              selectedRegionId: "",
              selectedClusterId: "",
              filterOptions: { providers: [], regions: [], clusters: [] },
            },
            app: { organizationId: "org-1" },
          },
        }),
      ],
    },
  });
}

describe("Kubernetes Nodes Page", () => {
  it("renders without crashing", () => {
    const wrapper = mountPage();
    expect(wrapper.exists()).toBe(true);
  });

  it("renders node section components", () => {
    const wrapper = mountPage();
    expect(wrapper.find("[data-testid='node-overview']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='node-resources']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='node-conditions']").exists()).toBe(true);
  });

  it("does not throw on unmount", () => {
    const wrapper = mountPage();
    expect(() => wrapper.unmount()).not.toThrow();
  });

  it("renders without error with cluster pre-selected", async () => {
    const wrapper = mount(NodesPage, {
      global: {
        stubs: globalStubs,
        plugins: [
          createTestingPinia({
            createSpy: vi.fn,
            initialState: {
              kubernetes: {
                selectedProvider: "gcp",
                selectedRegionId: "us-central1",
                selectedClusterId: "cluster-a",
                filterOptions: {
                  providers: [{ label: "GCP", value: "gcp" }],
                  regions: [{ label: "us-central1", value: "us-central1" }],
                  clusters: [{ label: "cluster-a", value: "cluster-a" }],
                },
              },
              app: { organizationId: "org-1" },
            },
          }),
        ],
      },
    });
    await flushPromises();
    expect(wrapper.exists()).toBe(true);
  });
});
