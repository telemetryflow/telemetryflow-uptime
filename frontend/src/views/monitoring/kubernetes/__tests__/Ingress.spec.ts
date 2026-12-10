/**
 * Kubernetes Ingress Page — component-level tests
 */

import { mount, flushPromises } from "@vue/test-utils";
import { describe, it, expect, vi } from "vitest";
import { createTestingPinia } from "@pinia/testing";
import IngressPage from "../ingress.vue";

vi.mock("@/api/kubernetes", () => ({
  kubernetesApi: {
    fetchIngresses: vi.fn().mockResolvedValue([]),
  },
}));

vi.mock("@/mocks/shared", () => ({
  randomId: (length = 32) => "x".repeat(length),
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
  IngressDetailDrawer: true,
  RegistryGraphPanel: true,
  NTag: true,
  NButton: true,
  NButtonGroup: true,
  NInput: true,
  NSpin: true,
  NSelect: true,
};

function mountPage() {
  return mount(IngressPage, {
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

describe("Kubernetes Ingress Page", () => {
  it("renders without crashing", () => {
    const wrapper = mountPage();
    expect(wrapper.exists()).toBe(true);
  });

  it("does not throw on unmount", () => {
    const wrapper = mountPage();
    expect(() => wrapper.unmount()).not.toThrow();
  });

  it("calls fetchIngresses on mount", async () => {
    const { kubernetesApi } = await import("@/api/kubernetes");
    mountPage();
    await flushPromises();
    expect(kubernetesApi.fetchIngresses).toHaveBeenCalled();
  });

  it("renders with non-empty ingress list", async () => {
    const { kubernetesApi } = await import("@/api/kubernetes");
    vi.mocked(kubernetesApi.fetchIngresses).mockResolvedValueOnce([
      { name: "my-ingress", namespace: "default", loadBalancers: ["10.0.0.1"], rules: [], createdAt: "" },
    ] as any);

    const wrapper = mountPage();
    await flushPromises();
    expect(wrapper.exists()).toBe(true);
  });
});
