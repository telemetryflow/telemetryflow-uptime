/**
 * Tests for Network Overview page (views/network/overview/index.vue)
 *
 * Revamped page: thin orchestrator + useNetworkOverviewData composable.
 * The page mounts, loads devices/overview/traps/top-talkers in parallel, then:
 *  - renders the KPI stat row from live device counts
 *  - shows the critical severity banner when devices are down
 *  - renders health donut segments + top lists
 *  - renders the recent traps table and quick links
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { createPinia } from "pinia";
import { createRouter, createMemoryHistory, type Router } from "vue-router";

// TfoDataTable wraps Naive UI's n-data-table, which requires an n-config-provider
// ancestor + ResizeObserver (absent in happy-dom). Stub it with a lightweight
// renderer that still emits each row's primitive cell values as text, so
// data-content assertions (e.g. trap names) remain meaningful.
const TfoDataTableStub = defineComponent({
  name: "TfoDataTable",
  props: { data: { type: Array, default: () => [] } },
  setup(props) {
    return () =>
      h(
        "div",
        { class: "stub-data-table" },
        (props.data as Record<string, unknown>[]).map((row, i) =>
          h(
            "div",
            { class: "stub-row", key: i },
            Object.values(row)
              .filter((v) => typeof v === "string" || typeof v === "number")
              .join(" "),
          ),
        ),
      );
  },
});

// ── Mocks ──────────────────────────────────────────────────────────────────

const mockGetDevices = vi.fn();
const mockGetOverview = vi.fn();
const mockGetTraps = vi.fn();
const mockGetTopTalkers = vi.fn();

vi.mock("@/api/network-monitoring", () => ({
  getDevices: (...args: unknown[]) => mockGetDevices(...args),
  getOverview: (...args: unknown[]) => mockGetOverview(...args),
  getTraps: (...args: unknown[]) => mockGetTraps(...args),
  getTopTalkers: (...args: unknown[]) => mockGetTopTalkers(...args),
}));

function makeDevice(overrides: Record<string, unknown> = {}) {
  return {
    id: "dev-001",
    name: "core-sw-01",
    host: "10.0.1.1",
    vendor: "Cisco",
    model: "Catalyst 9300",
    deviceClass: "switch",
    status: "up",
    uptime: 1000,
    osVersion: "IOS",
    snmpVersion: "v3",
    site: "DC",
    tags: [],
    cpu: 10,
    memory: 20,
    temperature: 40,
    interfaceCount: 48,
    interfacesDown: 0,
    lastPolled: new Date().toISOString(),
    organizationId: "org-default",
    ...overrides,
  };
}

function makeOverview(overrides: Record<string, unknown> = {}) {
  return {
    totalDevices: 2,
    devicesUp: 1,
    devicesDown: 1,
    devicesDegrade: 0,
    totalInterfaces: 4,
    interfacesDown: 1,
    bandwidthInBps: 895_000_000,
    bandwidthOutBps: 752_000_000,
    topSaturatedLinks: [{ device: "core-sw-01", iface: "Gi0/1", utilizationPct: 85 }],
    topErrorLinks: [{ device: "access-sw-01", iface: "Gi0/24", errorRatePct: 0.85 }],
    ...overrides,
  };
}

function makeTrap(overrides: Record<string, unknown> = {}) {
  return {
    id: "trap-001",
    deviceId: "dev-001",
    deviceName: "core-sw-01",
    sourceIp: "10.0.1.1",
    enterpriseOid: "1.3.6.1",
    trapName: "linkDown",
    severity: "critical",
    message: "Port down",
    timestamp: new Date().toISOString(),
    acknowledged: false,
    count: 1,
    ...overrides,
  };
}

function makeRouter(): Router {
  return createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/:pathMatch(.*)*", component: { template: "<div />" } }],
  });
}

import OverviewPage from "../overview/index.vue";

async function mountPage() {
  const router = makeRouter();
  await router.push("/");
  const wrapper = mount(OverviewPage, {
    global: {
      plugins: [router, createPinia()],
      stubs: { Teleport: true, TfoChart: true, TfoChartPanel: true, TfoDataTable: TfoDataTableStub },
    },
  });
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  vi.clearAllMocks();
  mockGetDevices.mockResolvedValue([
    makeDevice(),
    makeDevice({ id: "dev-002", name: "core-sw-02", status: "down" }),
  ]);
  mockGetOverview.mockResolvedValue(makeOverview());
  mockGetTraps.mockResolvedValue([makeTrap()]);
  mockGetTopTalkers.mockResolvedValue([
    {
      ip: "10.0.10.22",
      hostname: "api-server-01",
      bytesIn: 1000,
      bytesOut: 500,
      packetsIn: 10,
      packetsOut: 5,
      flowCount: 3,
      application: "https",
      asName: "Internal",
    },
  ]);
});

describe("Network Overview page", () => {
  it("loads all four data sources on mount", async () => {
    await mountPage();
    expect(mockGetDevices).toHaveBeenCalled();
    expect(mockGetOverview).toHaveBeenCalled();
    expect(mockGetTraps).toHaveBeenCalled();
    expect(mockGetTopTalkers).toHaveBeenCalled();
  });

  it("renders KPI stat cards from device counts", async () => {
    const wrapper = await mountPage();
    const text = wrapper.text();
    expect(text).toContain("Total Devices");
    expect(text).toContain("Degraded");
    expect(text).toContain("Bandwidth In");
  });

  it("shows the critical banner when a device is down", async () => {
    const wrapper = await mountPage();
    expect(wrapper.find(".tfo-severity-banner.is-critical").exists()).toBe(true);
    expect(wrapper.text()).toContain("1 device down");
  });

  it("hides the banner when everything is up", async () => {
    mockGetDevices.mockResolvedValue([makeDevice()]);
    mockGetTraps.mockResolvedValue([]);
    const wrapper = await mountPage();
    expect(wrapper.find(".tfo-severity-banner").exists()).toBe(false);
  });

  it("renders health donut legend and top bandwidth list", async () => {
    const wrapper = await mountPage();
    expect(wrapper.text()).toContain("Device Health");
    expect(wrapper.text()).toContain("Top Bandwidth Consumers");
    expect(wrapper.text()).toContain("api-server-01");
  });

  it("renders recent traps in the events table", async () => {
    const wrapper = await mountPage();
    expect(wrapper.text()).toContain("Recent Events & Traps");
    expect(wrapper.text()).toContain("linkDown");
  });

  it("renders quick links to network sub-features", async () => {
    const wrapper = await mountPage();
    expect(wrapper.text()).toContain("Traffic Analytics");
    expect(wrapper.text()).toContain("Firewall");
  });
});
