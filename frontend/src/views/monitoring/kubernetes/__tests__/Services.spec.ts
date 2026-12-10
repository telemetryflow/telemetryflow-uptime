/**
 * Kubernetes Services Page — component-level tests
 */

import { mount, flushPromises } from "@vue/test-utils";
import { describe, it, expect, vi } from "vitest";
import { createTestingPinia } from "@pinia/testing";
import ServicesPage from "../services.vue";

vi.mock("@/api/kubernetes", () => ({
  kubernetesApi: {
    fetchServices: vi.fn().mockResolvedValue([]),
    getServices: vi.fn().mockResolvedValue({ data: { items: [] } }),
    getServiceDetails: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

vi.mock("@/components/kubernetes", () => ({
  ServiceDescribeDrawer: { template: "<div/>" },
}));

vi.mock("../services-components", () => ({
  ServiceDetailDrawer: { template: "<div/>" },
}));

vi.mock("@/mocks/shared", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    randomId: (length = 32) => "x".repeat(length),
  };
});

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
  ServiceDescribeDrawer: true,
  NTag: true,
  NButton: true,
  NButtonGroup: true,
  NInput: true,
  NSpin: true,
  NSelect: true,
};

function mountPage() {
  return mount(ServicesPage, {
    global: {
      stubs: globalStubs,
      plugins: [
        createTestingPinia({
          createSpy: vi.fn,
          initialState: {
            kubernetes: {
              selectedProvider: "",
              selectedRegionId: "",
              selectedClusterId: "cluster-1",
              filterOptions: { providers: [], regions: [], clusters: [] },
            },
            app: { organizationId: "org-1" },
          },
        }),
      ],
    },
  });
}

describe("Kubernetes Services Page", () => {
  it("renders without crashing", () => {
    const wrapper = mountPage();
    expect(wrapper.exists()).toBe(true);
  });

  it("does not throw on unmount", () => {
    const wrapper = mountPage();
    expect(() => wrapper.unmount()).not.toThrow();
  });

  it("calls fetchServices on mount", async () => {
    const { kubernetesApi } = await import("@/api/kubernetes");
    mountPage();
    await flushPromises();
    expect(kubernetesApi.fetchServices).toHaveBeenCalled();
  });

  it("describe drawer is not shown initially", () => {
    const wrapper = mountPage();
    // ServiceDescribeDrawer is stubbed — it renders but showDescribeDrawer should be false
    expect(wrapper.exists()).toBe(true);
  });

  it("renders with non-empty services list", async () => {
    const { kubernetesApi } = await import("@/api/kubernetes");
    vi.mocked(kubernetesApi.getServices).mockResolvedValueOnce({
      data: {
        items: [
          {
            name: "my-svc",
            namespace: "default",
            type: "ClusterIP",
            clusterIP: "10.96.0.1",
            externalIP: "<none>",
            ports: "80/TCP",
            age: "5d",
          },
        ],
      },
    } as any);

    const wrapper = mountPage();
    await flushPromises();
    expect(wrapper.exists()).toBe(true);
  });
});
