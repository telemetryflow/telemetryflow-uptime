/**
 * Kubernetes Endpoints Page — component-level tests
 */

import { mount, flushPromises } from "@vue/test-utils";
import { describe, it, expect, vi } from "vitest";
import { createTestingPinia } from "@pinia/testing";
import EndpointsPage from "../endpoints.vue";

vi.mock("@/api/kubernetes", () => ({
  kubernetesApi: {
    fetchEndpoints: vi.fn().mockResolvedValue([]),
  },
}));

// Keep transitive mock-data helpers resolvable (randomId is imported by
// several mock modules pulled in through the endpoints view graph).
vi.mock("@/mocks/shared", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    randomId: (length = 32) => "x".repeat(length),
  };
});

const globalStubs = {
  EndpointsDetailDrawer: true,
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
  NTag: true,
  NButton: true,
  NButtonGroup: true,
  NInput: true,
  NSpin: true,
  NSelect: true,
};

function mountPage() {
  return mount(EndpointsPage, {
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

describe("Kubernetes Endpoints Page", () => {
  it("renders without crashing", () => {
    const wrapper = mountPage();
    expect(wrapper.exists()).toBe(true);
  });

  it("does not throw on unmount", () => {
    const wrapper = mountPage();
    expect(() => wrapper.unmount()).not.toThrow();
  });

  it("calls fetchEndpoints on mount", async () => {
    const { kubernetesApi } = await import("@/api/kubernetes");
    mountPage();
    await flushPromises();
    expect(kubernetesApi.fetchEndpoints).toHaveBeenCalled();
  });

  it("renders with filter state pre-set", async () => {
    const wrapper = mount(EndpointsPage, {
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
