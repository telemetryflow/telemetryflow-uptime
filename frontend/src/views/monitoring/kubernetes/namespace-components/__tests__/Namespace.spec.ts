/**
 * Kubernetes Namespace Page — component-level tests
 */

import { mount, flushPromises } from "@vue/test-utils";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { createTestingPinia } from "@pinia/testing";
import NamespacePage from "../../namespace.vue";

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ params: {} }),
}));

vi.mock("@/api/kubernetes", () => ({
  kubernetesApi: {
    getNamespaceLogs: vi.fn().mockResolvedValue({ data: { lines: [] } }),
    getNamespaceDetails: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

vi.mock("@/composables/useResourceEvents", () => ({
  useResourceEvents: () => ({
    events: { value: [] },
    loading: { value: false },
    fetchEvents: vi.fn(),
  }),
}));

vi.mock("../../namespace-components", () => ({
  OverviewSection: { template: "<div data-testid='ns-overview'/>" },
  ResourcesSection: { template: "<div data-testid='ns-resources'/>" },
  WorkloadsSection: { template: "<div data-testid='ns-workloads'/>" },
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
  RegistryGraphPanel: true,
  ResourceEventsSection: true,
  NSelect: true,
  NTag: true,
  NButton: true,
  NButtonGroup: true,
  NTooltip: true,
  NCollapse: true,
  NCollapseItem: true,
  NInput: true,
  NSpin: true,
  NEmpty: true,
};

function mountPage() {
  return mount(NamespacePage, {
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

describe("Kubernetes Namespace Page", () => {
  it("renders without crashing", () => {
    const wrapper = mountPage();
    expect(wrapper.exists()).toBe(true);
  });

  it("renders namespace section components", () => {
    const wrapper = mountPage();
    expect(wrapper.find("[data-testid='ns-overview']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='ns-resources']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='ns-workloads']").exists()).toBe(true);
  });

  it("does not throw on unmount", () => {
    const wrapper = mountPage();
    expect(() => wrapper.unmount()).not.toThrow();
  });

  it("mounts with populated filter options", async () => {
    const wrapper = mount(NamespacePage, {
      global: {
        stubs: globalStubs,
        plugins: [
          createTestingPinia({
            createSpy: vi.fn,
            initialState: {
              kubernetes: {
                selectedProvider: "aws",
                selectedRegionId: "us-east-1",
                selectedClusterId: "cluster-1",
                filterOptions: {
                  providers: [{ label: "AWS", value: "aws" }],
                  regions: [{ label: "us-east-1", value: "us-east-1" }],
                  clusters: [{ label: "cluster-1", value: "cluster-1" }],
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
