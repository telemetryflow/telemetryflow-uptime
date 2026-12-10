/**
 * Kubernetes Pods Page — component-level tests
 */

import { mount, flushPromises } from "@vue/test-utils";
import { describe, it, expect, vi } from "vitest";
import { createTestingPinia } from "@pinia/testing";
import PodsPage from "../../pods.vue";

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ params: {} }),
}));

vi.mock("@/api/kubernetes", () => ({
  kubernetesApi: {
    getPodLogs: vi.fn().mockResolvedValue({ data: { lines: [] } }),
    getPodDetails: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

vi.mock("@/composables/useResourceEvents", () => ({
  useResourceEvents: () => ({
    events: { value: [] },
    loading: { value: false },
    fetchEvents: vi.fn(),
  }),
}));

vi.mock("../../pods-components", () => ({
  OverviewSection: { template: "<div data-testid='pod-overview'/>" },
  ResourcesSection: { template: "<div data-testid='pod-resources'/>" },
  HealthSection: { template: "<div data-testid='pod-health'/>" },
}));

vi.mock("@/components/kubernetes", () => ({
  PodDescribeDrawer: { template: "<div/>" },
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
  PodDescribeDrawer: true,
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
  return mount(PodsPage, {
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

describe("Kubernetes Pods Page", () => {
  it("renders without crashing", () => {
    const wrapper = mountPage();
    expect(wrapper.exists()).toBe(true);
  });

  it("renders pod section components", () => {
    const wrapper = mountPage();
    expect(wrapper.find("[data-testid='pod-overview']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='pod-resources']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='pod-health']").exists()).toBe(true);
  });

  it("does not throw on unmount", () => {
    const wrapper = mountPage();
    expect(() => wrapper.unmount()).not.toThrow();
  });

  it("renders with populated filter options", async () => {
    const wrapper = mount(PodsPage, {
      global: {
        stubs: globalStubs,
        plugins: [
          createTestingPinia({
            createSpy: vi.fn,
            initialState: {
              kubernetes: {
                selectedProvider: "aws",
                selectedRegionId: "us-west-2",
                selectedClusterId: "eks-staging",
                filterOptions: {
                  providers: [{ label: "AWS", value: "aws" }],
                  regions: [{ label: "us-west-2", value: "us-west-2" }],
                  clusters: [{ label: "eks-staging", value: "eks-staging" }],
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
