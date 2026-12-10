/**
 * Unit Tests for MonitorList View
 * Feature: frontend-backend-uptime-monitoring-integration
 * Task 11.1: Write unit test for empty state
 * 
 * Tests specific edge cases and requirements:
 * - Requirement 1.3: Display message when no monitors are configured
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { mount } from '@vue/test-utils';
import { createPinia, setActivePinia } from 'pinia';
import { createRouter, createMemoryHistory } from 'vue-router';
import MonitorList from '../uptime/components/MonitorList.vue';
import { useUptimeStore } from "@/store";

vi.mock("@/config", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/config")>()),
  config: {
    useMock: true,
    limitDataMax: 100000,
    refreshInterval: 30000,
    apiUrl: "",
    baseUrl: "/",
    enableCache: false,
    cacheTTL: 0,
    limitData: 50000,
  },
  default: {
    useMock: true,
    limitDataMax: 100000,
    refreshInterval: 30000,
    apiUrl: "",
    baseUrl: "/",
    enableCache: false,
    cacheTTL: 0,
    limitData: 50000,
  },
}));

vi.mock("@/api/uptime", () => ({
  uptimeApi: {
    listMonitors: vi.fn().mockResolvedValue({ data: [], total: 0, page: 1, pageSize: 20, totalPages: 0, hasNext: false, hasPrevious: false }),
    getMonitor: vi.fn().mockResolvedValue(null),
    getMonitorStats: vi.fn().mockResolvedValue(null),
    getMonitorChecks: vi.fn().mockResolvedValue([]),
    getDailyStats: vi.fn().mockResolvedValue([]),
    getHourlyStats: vi.fn().mockResolvedValue([]),
    createMonitor: vi.fn(),
    updateMonitor: vi.fn(),
    deleteMonitor: vi.fn(),
    pauseMonitor: vi.fn(),
    resumeMonitor: vi.fn(),
  },
}));

vi.mock('naive-ui', async () => {
  const actual = await vi.importActual('naive-ui');
  return {
    ...actual,
    useMessage: () => ({
      success: vi.fn(),
      error: vi.fn(),
      warning: vi.fn(),
      info: vi.fn(),
    }),
  };
});

const router = createRouter({
  history: createMemoryHistory(),
  routes: [
    {
      path: '/monitoring/uptime',
      name: 'UptimeMonitoring',
      component: { template: '<div>Uptime Monitoring</div>' },
    },
  ],
});

describe('MonitorList View - Unit Tests', () => {
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
  });

  describe('Empty State Display (Requirement 1.3)', () => {
    it('should display empty state message when monitors array is empty', async () => {
      const store = useUptimeStore();

      vi.spyOn(store, 'fetchMonitors').mockResolvedValue(undefined);

      const wrapper = mount(MonitorList, {
        global: {
          plugins: [pinia, router],
          stubs: {
            MonitorCard: true,
            NButton: true,
            NInput: true,
            NSelect: true,
            NSpace: true,
            NPagination: true,
            NSpin: true,
            NEmpty: {
              template: '<div class="n-empty"><slot name="icon" /><div class="n-empty-description"><slot /></slot></div><div class="n-empty-extra"><slot name="extra" /></div></div>',
            },
            NAlert: true,
            Icon: true,
          },
        },
      });

      store.monitors = [];
      store.loading = false;
      store.error = null;
      store.total = 0;

      await wrapper.vm.$nextTick();

      const emptyContainer = wrapper.find('.empty-container');
      expect(emptyContainer.exists()).toBe(true);

      const emptyMessage = wrapper.find('.empty-message');
      expect(emptyMessage.exists()).toBe(true);
      expect(emptyMessage.text()).toContain('Get started by creating your first uptime monitor');

      const monitorsGrid = wrapper.find('.monitors-grid');
      expect(monitorsGrid.exists()).toBe(false);

      const pagination = wrapper.find('.pagination-container');
      expect(pagination.exists()).toBe(false);
    });

    it('should display "No monitors configured" description when empty without filters', async () => {
      const store = useUptimeStore();

      vi.spyOn(store, 'fetchMonitors').mockResolvedValue(undefined);

      const wrapper = mount(MonitorList, {
        global: {
          plugins: [pinia, router],
          stubs: {
            MonitorCard: true,
            NButton: true,
            NInput: true,
            NSelect: true,
            NSpace: true,
            NPagination: true,
            NSpin: true,
            NEmpty: true,
            NAlert: true,
            Icon: true,
          },
        },
      });

      store.monitors = [];
      store.loading = false;
      store.error = null;
      store.total = 0;

      await wrapper.vm.$nextTick();

      const emptyContainer = wrapper.find('.empty-container');
      expect(emptyContainer.exists()).toBe(true);
      expect(emptyContainer.text()).toContain('No monitors configured');
    });

    it('should display "No monitors found" when empty with filters applied', async () => {
      const store = useUptimeStore();

      vi.spyOn(store, 'fetchMonitors').mockResolvedValue(undefined);

      const wrapper = mount(MonitorList, {
        global: {
          plugins: [pinia, router],
          stubs: {
            MonitorCard: true,
            NButton: true,
            NInput: true,
            NSelect: true,
            NSpace: true,
            NPagination: true,
            NSpin: true,
            NEmpty: true,
            NAlert: true,
            Icon: true,
          },
        },
      });

      store.monitors = [];
      store.loading = false;
      store.error = null;
      store.total = 0;

      await wrapper.vm.$nextTick();

      const nameInput = wrapper.find('input[placeholder="Search by name..."]');
      if (nameInput.exists()) {
        await nameInput.setValue('test-monitor');
        await wrapper.vm.$nextTick();
      }

      const emptyContainer = wrapper.findAll('.empty-container');
      const noResultsContainer = emptyContainer.length > 1 ? emptyContainer[1] : emptyContainer[0];
      expect(noResultsContainer.exists()).toBe(true);
      expect(noResultsContainer.text()).toContain('No monitors found');
    });

    it('should show "Create Monitor" button in empty state', async () => {
      const store = useUptimeStore();

      vi.spyOn(store, 'fetchMonitors').mockResolvedValue(undefined);

      const wrapper = mount(MonitorList, {
        global: {
          plugins: [pinia, router],
          stubs: {
            MonitorCard: true,
            NButton: true,
            NInput: true,
            NSelect: true,
            NSpace: true,
            NPagination: true,
            NSpin: true,
            NEmpty: true,
            NAlert: true,
            Icon: true,
          },
        },
      });

      store.monitors = [];
      store.loading = false;
      store.error = null;
      store.total = 0;

      await wrapper.vm.$nextTick();

      const emptyContainer = wrapper.find('.empty-container');
      expect(emptyContainer.exists()).toBe(true);
      expect(emptyContainer.text()).toContain('Create Monitor');
    });

    it('should not display empty state when monitors exist', async () => {
      const store = useUptimeStore();

      vi.spyOn(store, 'fetchMonitors').mockResolvedValue(undefined);

      const wrapper = mount(MonitorList, {
        global: {
          plugins: [pinia, router],
          stubs: {
            MonitorCard: {
              template: '<div class="monitor-card">Monitor Card</div>',
            },
            NButton: true,
            NInput: true,
            NSelect: true,
            NSpace: true,
            NPagination: true,
            NSpin: true,
            NEmpty: true,
            NAlert: true,
            Icon: true,
          },
        },
      });

      store.monitors = [
        {
          id: '1',
          name: 'Test Monitor',
          url: 'https://example.com',
          type: 'https',
          status: 'up',
          interval: 60,
          timeout: 30,
          retries: 3,
          isActive: true,
          isPaused: false,
          consecutiveDownCount: 0,
          consecutiveUpCount: 10,
          heartbeats: [],
          tags: [],
          organizationId: 'org-1',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        },
      ];
      store.loading = false;
      store.error = null;
      store.total = 1;

      await wrapper.vm.$nextTick();

      const emptyContainer = wrapper.find('.empty-container');
      expect(emptyContainer.exists()).toBe(false);

      const monitorsGrid = wrapper.find('.monitors-grid');
      expect(monitorsGrid.exists()).toBe(true);

      const monitorCards = wrapper.findAll('.monitor-card');
      expect(monitorCards.length).toBe(1);
    });

    it('should not display empty state when loading', async () => {
      const store = useUptimeStore();

      vi.spyOn(store, 'fetchMonitors').mockResolvedValue(undefined);

      const wrapper = mount(MonitorList, {
        global: {
          plugins: [pinia, router],
          stubs: {
            MonitorCard: true,
            NButton: true,
            NInput: true,
            NSelect: true,
            NSpace: true,
            NPagination: true,
            NSpin: true,
            NEmpty: true,
            NAlert: true,
            Icon: true,
          },
        },
      });

      store.monitors = [];
      store.loading = true;
      store.error = null;
      store.total = 0;

      await wrapper.vm.$nextTick();

      const emptyContainer = wrapper.find('.empty-container');
      expect(emptyContainer.exists()).toBe(false);

      const loadingContainer = wrapper.find('.loading-container');
      expect(loadingContainer.exists()).toBe(true);

      expect(loadingContainer.text()).toContain('Loading monitors');
    });
  });

  describe('Loading State', () => {
    it('should display loading spinner when loading is true', async () => {
      const store = useUptimeStore();

      vi.spyOn(store, 'fetchMonitors').mockResolvedValue(undefined);

      const wrapper = mount(MonitorList, {
        global: {
          plugins: [pinia, router],
          stubs: {
            MonitorCard: true,
            NButton: true,
            NInput: true,
            NSelect: true,
            NSpace: true,
            NPagination: true,
            NSpin: {
              template: '<div class="n-spin"><slot name="description" /></div>',
            },
            NEmpty: true,
            NAlert: true,
            Icon: true,
          },
        },
      });

      store.loading = true;
      store.monitors = [];

      await wrapper.vm.$nextTick();

      const loadingContainer = wrapper.find('.loading-container');
      expect(loadingContainer.exists()).toBe(true);

      const monitorsGrid = wrapper.find('.monitors-grid');
      expect(monitorsGrid.exists()).toBe(false);
    });

    it('should hide loading spinner when loading is false', async () => {
      const store = useUptimeStore();

      vi.spyOn(store, 'fetchMonitors').mockResolvedValue(undefined);

      const wrapper = mount(MonitorList, {
        global: {
          plugins: [pinia, router],
          stubs: {
            MonitorCard: true,
            NButton: true,
            NInput: true,
            NSelect: true,
            NSpace: true,
            NPagination: true,
            NSpin: true,
            NEmpty: true,
            NAlert: true,
            Icon: true,
          },
        },
      });

      store.loading = true;
      store.monitors = [];
      await wrapper.vm.$nextTick();

      expect(wrapper.find('.loading-container').exists()).toBe(true);

      store.loading = false;
      await wrapper.vm.$nextTick();

      expect(wrapper.find('.loading-container').exists()).toBe(false);
    });
  });

  describe('Error State', () => {
    it('should display error alert when error exists', async () => {
      const store = useUptimeStore();

      vi.spyOn(store, 'fetchMonitors').mockResolvedValue(undefined);

      const wrapper = mount(MonitorList, {
        global: {
          plugins: [pinia, router],
          stubs: {
            MonitorCard: true,
            NButton: true,
            NInput: true,
            NSelect: true,
            NSpace: true,
            NPagination: true,
            NSpin: true,
            NEmpty: true,
            NAlert: true,
            Icon: true,
          },
        },
      });

      store.error = 'Failed to fetch monitors';
      store.loading = false;
      store.monitors = [];

      await wrapper.vm.$nextTick();

      const errorAlert = wrapper.find('.error-alert');
      expect(errorAlert.exists()).toBe(true);

      expect(errorAlert.text()).toContain('Failed to fetch monitors');
    });

    it('should display retry button in error state', async () => {
      const store = useUptimeStore();

      const fetchMonitorsSpy = vi.spyOn(store, 'fetchMonitors').mockResolvedValue(undefined);

      const wrapper = mount(MonitorList, {
        global: {
          plugins: [pinia, router],
          stubs: {
            MonitorCard: true,
            NButton: {
              template: '<button class="n-button" @click="$emit(\'click\')"><slot /><slot name="icon" /></button>',
            },
            NInput: true,
            NSelect: true,
            NSpace: true,
            NPagination: true,
            NSpin: true,
            NEmpty: true,
            NAlert: {
              template: '<div class="n-alert"><div class="n-alert-header"><slot name="header" /></div><div class="n-alert-content"><slot /></div></div>',
            },
            Icon: true,
          },
        },
      });

      store.error = 'Failed to fetch monitors';
      store.loading = false;
      store.monitors = [];

      await wrapper.vm.$nextTick();

      const retryButton = wrapper.find('.error-content .n-button');
      expect(retryButton.exists()).toBe(true);
      expect(retryButton.text()).toContain('Retry');

      await retryButton.trigger('click');
      await wrapper.vm.$nextTick();

      expect(fetchMonitorsSpy).toHaveBeenCalled();
    });

    it('should hide error alert when error is cleared', async () => {
      const store = useUptimeStore();

      vi.spyOn(store, 'fetchMonitors').mockResolvedValue(undefined);

      const wrapper = mount(MonitorList, {
        global: {
          plugins: [pinia, router],
          stubs: {
            MonitorCard: true,
            NButton: true,
            NInput: true,
            NSelect: true,
            NSpace: true,
            NPagination: true,
            NSpin: true,
            NEmpty: true,
            NAlert: {
              template: '<div class="n-alert"><slot /></div>',
            },
            Icon: true,
          },
        },
      });

      store.error = 'Failed to fetch monitors';
      store.loading = false;
      await wrapper.vm.$nextTick();

      expect(wrapper.find('.error-alert').exists()).toBe(true);

      store.error = null;
      await wrapper.vm.$nextTick();

      expect(wrapper.find('.error-alert').exists()).toBe(false);
    });
  });
});
