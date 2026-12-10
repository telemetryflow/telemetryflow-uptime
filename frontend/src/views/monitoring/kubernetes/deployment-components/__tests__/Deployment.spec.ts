/**
 * Kubernetes Deployment Page — component-level tests
 */

import { mount, flushPromises } from "@vue/test-utils";
import { describe, it, expect, vi } from "vitest";
import { createTestingPinia } from "@pinia/testing";
import DeploymentPage from "../../deployment.vue";

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ params: {} }),
}));

vi.mock("@/api/kubernetes", () => ({
  kubernetesApi: {
    getDeploymentLogs: vi.fn().mockResolvedValue({ data: { lines: [] } }),
    getDeploymentDetails: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

vi.mock("@/composables/useResourceEvents", () => ({
  useResourceEvents: () => ({
    events: { value: [] },
    loading: { value: false },
    fetchEvents: vi.fn(),
  }),
}));

vi.mock("../../deployment-components", () => ({
  OverviewSection: { template: "<div data-testid='deploy-overview'/>" },
  ReplicasSection: { template: "<div data-testid='deploy-replicas'/>" },
  DeploymentDetailDrawer: { template: "<div data-testid='deploy-detail-drawer'/>" },
}));

vi.mock("@/mocks/shared", () => ({
  SERVICE_METADATA: {},
  randomId: (length = 32) => "x".repeat(length),
  randomBetween: (min: number, max: number) => (min + max) / 2,
  getServiceMetadata: (_service: string) => ({
    version: "1.0.0",
    language: "unknown",
    framework: "unknown",
    sdkVersion: "1.0.0",
    replicas: 2,
  }),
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
  NTimeline: true,
  NTimelineItem: true,
  NInput: true,
  NSpin: true,
  NEmpty: true,
};

function mountPage() {
  return mount(DeploymentPage, {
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

describe("Kubernetes Deployment Page", () => {
  it("renders without crashing", () => {
    const wrapper = mountPage();
    expect(wrapper.exists()).toBe(true);
  });

  it("renders deployment section components", () => {
    const wrapper = mountPage();
    expect(wrapper.find("[data-testid='deploy-overview']").exists()).toBe(true);
    expect(wrapper.find("[data-testid='deploy-replicas']").exists()).toBe(true);
  });

  it("does not throw on unmount", () => {
    const wrapper = mountPage();
    expect(() => wrapper.unmount()).not.toThrow();
  });

  it("renders with cluster selected", async () => {
    const wrapper = mount(DeploymentPage, {
      global: {
        stubs: globalStubs,
        plugins: [
          createTestingPinia({
            createSpy: vi.fn,
            initialState: {
              kubernetes: {
                selectedProvider: "eks",
                selectedRegionId: "us-west-2",
                selectedClusterId: "usw2-prod-01",
                filterOptions: {
                  providers: [{ label: "EKS", value: "eks" }],
                  regions: [{ label: "us-west-2", value: "us-west-2" }],
                  clusters: [{ label: "prod-cluster-01", value: "usw2-prod-01" }],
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
