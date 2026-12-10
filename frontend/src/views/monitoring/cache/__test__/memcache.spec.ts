/**
 * Unit tests: Cache Monitoring — Memcache
 *
 * Covers the Memcache overview and detail pages plus the engine-specific
 * metric paths (bytes / cmd_get / curr_connections). All Tfo platform
 * components are stubbed; config.useMock forced false.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { defineComponent } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { createRouter, createMemoryHistory } from 'vue-router';

// ── Global mocks ──────────────────────────────────────────────────────────────

vi.mock('@/config', () => ({ config: { useMock: false }, whiteLabelConfig: { theme: {} }, default: { useMock: false, whiteLabelConfig: { theme: {} } } }));

vi.mock('@/store', () => ({
  useAppStore: () => ({ refreshInterval: 0, globalTimeRange: { start: Date.now() - 3600000, end: Date.now() } }),
}));

const mockInstance = {
  id: 'memcache-1',
  name: 'memcache-prod',
  displayName: 'Production Memcached',
  type: 'memcache',
  host: 'memcache.internal',
  port: 11211,
  version: '1.6.24',
  status: 'healthy',
  mode: 'standalone',
  maxmemory: '2gb',
  evictionPolicy: 'LRU',
  lastSeenAt: new Date().toISOString(),
  tags: { env: 'production' },
};

const mockSeries = Array.from({ length: 10 }, (_, i) => ({
  timestamp: new Date(Date.now() - i * 60000).toISOString(),
  metric_name: 'metric',
  avg: 100,
  min: 80,
  max: 120,
}));

const mockMetrics = {
  bytes: mockSeries,
  hit_rate: mockSeries,
  cmd_get: mockSeries,
  curr_connections: mockSeries,
  evictions: mockSeries,
  cmd_set: mockSeries,
};

vi.mock('@/api/cache-memcache', () => ({
  listInstances: vi.fn().mockResolvedValue([mockInstance]),
  getInstance: vi.fn().mockResolvedValue(mockInstance),
  getMetrics: vi.fn().mockResolvedValue(mockMetrics),
  ENDPOINTS: { LIST: '/cache-monitoring/memcache' },
}));

vi.mock('@/api/cache-redis', () => ({
  listInstances: vi.fn().mockResolvedValue([]),
  getInstance: vi.fn().mockResolvedValue(null),
  getMetrics: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/api/cache-valkey', () => ({
  listInstances: vi.fn().mockResolvedValue([]),
  getInstance: vi.fn().mockResolvedValue(null),
  getMetrics: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/mocks/cache-monitoring-data', () => ({
  MOCK_CACHE_INSTANCES: [],
  MOCK_REDIS_SLOWLOG: [],
  getMockCacheMetrics: () => ({}),
}));

// ── Helpers ───────────────────────────────────────────────────────────────────

const stub = (name: string) => defineComponent({ name, template: '<slot />' });

const globalStubs = {
  TfoPageHeader: stub('TfoPageHeader'),
  TfoButton: stub('TfoButton'),
  TfoIcon: stub('TfoIcon'),
  TfoBadge: stub('TfoBadge'),
  TfoCard: stub('TfoCard'),
  TfoChartPanel: stub('TfoChartPanel'),
  TfoHealthDonut: stub('TfoHealthDonut'),
  TfoTopListCard: stub('TfoTopListCard'),
  TfoSeverityBanner: stub('TfoSeverityBanner'),
  TfoDataTable: stub('TfoDataTable'),
  TfoStatCard: stub('TfoStatCard'),
  TfoSpinner: stub('TfoSpinner'),
  TfoKeyValueGrid: stub('TfoKeyValueGrid'),
  TfoEvents: stub('TfoEvents'),
  TfoRawJson: stub('TfoRawJson'),
  TfoEmptyState: stub('TfoEmptyState'),
  TfoTableActionMenu: stub('TfoTableActionMenu'),
  CacheKpiRow: stub('CacheKpiRow'),
  CacheInstanceTable: stub('CacheInstanceTable'),
  CacheKeyspaceTable: stub('CacheKeyspaceTable'),
  CacheSlowlogTable: stub('CacheSlowlogTable'),
};

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/signals/cache/memcache', name: 'CacheMemcacheOverview', component: { template: '<div />' } },
      { path: '/signals/cache/memcache/:id', name: 'CacheMemcacheDetail', component: { template: '<div />' } },
    ],
  });
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('Memcache Overview', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('mounts without errors', async () => {
    const router = makeRouter();
    await router.push('/signals/cache/memcache');

    const CacheOverviewPage = (await import('../shared/CacheOverviewPage.vue')).default;
    const wrapper = mount(CacheOverviewPage, {
      props: { engineKey: 'memcache' },
      global: { plugins: [createPinia(), router], stubs: globalStubs },
    });

    await flushPromises();
    expect(wrapper.exists()).toBe(true);
  });

  it('calls listInstances with memcache API on mount', async () => {
    const router = makeRouter();
    await router.push('/signals/cache/memcache');
    const { listInstances } = await import('@/api/cache-memcache');

    const CacheOverviewPage = (await import('../shared/CacheOverviewPage.vue')).default;
    mount(CacheOverviewPage, {
      props: { engineKey: 'memcache' },
      global: { plugins: [createPinia(), router], stubs: globalStubs },
    });

    await flushPromises();
    expect(listInstances).toHaveBeenCalled();
  });

  it('calls getMetrics for each discovered instance', async () => {
    const router = makeRouter();
    await router.push('/signals/cache/memcache');
    const { getMetrics } = await import('@/api/cache-memcache');

    const CacheOverviewPage = (await import('../shared/CacheOverviewPage.vue')).default;
    mount(CacheOverviewPage, {
      props: { engineKey: 'memcache' },
      global: { plugins: [createPinia(), router], stubs: globalStubs },
    });

    await flushPromises();
    expect(getMetrics).toHaveBeenCalledWith('memcache-1');
  });
});

describe('Memcache Detail', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('mounts with instance id from route', async () => {
    const router = makeRouter();
    await router.push('/signals/cache/memcache/memcache-1');

    const CacheDetailPage = (await import('../shared/CacheDetailPage.vue')).default;
    const wrapper = mount(CacheDetailPage, {
      props: { engineKey: 'memcache' },
      global: { plugins: [createPinia(), router], stubs: globalStubs },
    });

    await flushPromises();
    expect(wrapper.exists()).toBe(true);
  });

  it('fetches instance and metrics on mount', async () => {
    const router = makeRouter();
    await router.push('/signals/cache/memcache/memcache-1');
    const { getInstance, getMetrics } = await import('@/api/cache-memcache');

    const CacheDetailPage = (await import('../shared/CacheDetailPage.vue')).default;
    mount(CacheDetailPage, {
      props: { engineKey: 'memcache' },
      global: { plugins: [createPinia(), router], stubs: globalStubs },
    });

    await flushPromises();
    expect(getInstance).toHaveBeenCalledWith('memcache-1');
    expect(getMetrics).toHaveBeenCalledWith('memcache-1');
  });

  it('slowlog section is hidden for memcache engine', async () => {
    const router = makeRouter();
    await router.push('/signals/cache/memcache/memcache-1');

    const CacheDetailPage = (await import('../shared/CacheDetailPage.vue')).default;
    const wrapper = mount(CacheDetailPage, {
      props: { engineKey: 'memcache' },
      global: { plugins: [createPinia(), router], stubs: globalStubs },
    });

    await flushPromises();
    // CacheSlowlogTable must not be rendered for memcache
    expect(wrapper.findComponent({ name: 'CacheSlowlogTable' }).exists()).toBe(false);
  });
});

describe('Memcache engine config', () => {
  it('memcache metricKeys map to memcache-native keys', async () => {
    const { CACHE_ENGINES } = await import('../shared/cacheEngine');
    const cfg = CACHE_ENGINES.memcache;
    expect(cfg.metricKeys.memory).toBe('bytes');
    expect(cfg.metricKeys.throughput).toBe('cmd_get');
    expect(cfg.metricKeys.clients).toBe('curr_connections');
    expect(cfg.metricKeys.evictions).toBe('evictions');
  });

  it('memcache has commandKeys for GET and SET', async () => {
    const { CACHE_ENGINES } = await import('../shared/cacheEngine');
    const keys = CACHE_ENGINES.memcache.commandKeys ?? [];
    const labels = keys.map((k) => k.label);
    expect(labels).toContain('GET');
    expect(labels).toContain('SET');
  });
});
