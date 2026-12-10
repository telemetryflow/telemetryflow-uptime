/**
 * Kubernetes PersistentVolume Page — component-level tests
 */

import { mount, flushPromises } from "@vue/test-utils";
import { describe, it, expect, vi } from "vitest";
import { createTestingPinia } from "@pinia/testing";
import PvPage from "../../pv.vue";

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ params: {} }),
}));

vi.mock("@/api/kubernetes", () => ({
  kubernetesApi: {
    getPersistentVolumeLogs: vi.fn().mockResolvedValue({ data: { lines: [] } }),
    getPersistentVolumeDetails: vi.fn().mockResolvedValue({ data: {} }),
    getPersistentVolumes: vi.fn().mockResolvedValue({ data: { items: [] } }),
  },
}));

vi.mock("@/composables/useResourceEvents", () => ({
  useResourceEvents: () => ({
    events: { value: [] },
    loading: { value: false },
    fetchEvents: vi.fn(),
  }),
}));

vi.mock("../../pv-components", () => ({
  OverviewSection: { template: "<div data-testid='pv-overview'/>" },
  StorageSection: { template: "<div data-testid='pv-storage'/>" },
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
  return mount(PvPage, {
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

describe("Kubernetes PersistentVolume Page", () => {
  it("renders without crashing", () => {
    const wrapper = mountPage();
    expect(wrapper.exists()).toBe(true);
  });

  it("renders PV section components", () => {
    const wrapper = mountPage();
    expect(wrapper.find("[data-testid='pv-overview']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='pv-storage']").exists()).toBe(true);
  });

  it("does not throw on unmount", () => {
    const wrapper = mountPage();
    expect(() => wrapper.unmount()).not.toThrow();
  });

  it("renders with selected cluster context", async () => {
    const wrapper = mount(PvPage, {
      global: {
        stubs: globalStubs,
        plugins: [
          createTestingPinia({
            createSpy: vi.fn,
            initialState: {
              kubernetes: {
                selectedProvider: "aws",
                selectedRegionId: "eu-west-1",
                selectedClusterId: "eks-prod",
                filterOptions: {
                  providers: [{ label: "AWS", value: "aws" }],
                  regions: [{ label: "eu-west-1", value: "eu-west-1" }],
                  clusters: [{ label: "eks-prod", value: "eks-prod" }],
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
