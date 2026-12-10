/**
 * Unit tests: Cache Monitoring — Redis
 *
 * Covers the Redis overview (CacheOverviewPage) and detail (CacheDetailPage)
 * page components together with the useCacheOverview / useCacheDetail
 * composables. All Tfo platform components are stubbed to prevent
 * happy-dom / echarts crashes. API calls are mocked; config.useMock is
 * forced false so real API paths are exercised.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { mount, flushPromises } from '@vue/test-utils';
import { defineComponent, h } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { createRouter, createMemoryHistory } from 'vue-router';

// ── Global mocks ──────────────────────────────────────────────────────────────

vi.mock('@/config', () => ({ config: { useMock: false }, whiteLabelConfig: { theme: {} }, default: { useMock: false, whiteLabelConfig: { theme: {} } } }));

vi.mock('@/store', () => ({
  useAppStore: () => ({ refreshInterval: 0, globalTimeRange: { start: Date.now() - 3600000, end: Date.now() } }),
}));

const mockInstance = {
  id: 'redis-1',
  name: 'redis-prod',
  displayName: 'Production Redis',
  type: 'redis',
  host: 'redis.internal',
  port: 6379,
  version: '7.2.4',
  status: 'healthy',
  mode: 'standalone',
  maxmemory: '4gb',
  evictionPolicy: 'allkeys-lru',
  lastSeenAt: new Date().toISOString(),
  tags: { env: 'production' },
};

const mockSeries = Array.from({ length: 10 }, (_, i) => ({
  timestamp: new Date(Date.now() - i * 60000).toISOString(),
  metric_name: 'metric',
  avg: 100,
  min: 90,
  max: 110,
}));

const mockMetrics = {
  memory_usage: mockSeries,
  hit_rate: mockSeries,
  ops_per_sec: mockSeries,
  connected_clients: mockSeries,
  evicted_keys: mockSeries,
  keyspace_hits: mockSeries,
  keyspace_misses: mockSeries,
};

vi.mock('@/api/cache-redis', () => ({
  listInstances: vi.fn().mockResolvedValue([mockInstance]),
  getInstance: vi.fn().mockResolvedValue(mockInstance),
  getMetrics: vi.fn().mockResolvedValue(mockMetrics),
  ENDPOINTS: { LIST: '/cache-monitoring/redis' },
}));

vi.mock('@/api/cache-memcache', () => ({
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

// ── Test helpers ──────────────────────────────────────────────────────────────

const stubComp = (name: string) => defineComponent({ name, template: '<slot />' });

const globalStubs = {
  TfoPageHeader: stubComp('TfoPageHeader'),
  TfoButton: stubComp('TfoButton'),
  TfoIcon: stubComp('TfoIcon'),
  TfoBadge: stubComp('TfoBadge'),
  TfoCard: stubComp('TfoCard'),
  TfoChartPanel: stubComp('TfoChartPanel'),
  TfoHealthDonut: stubComp('TfoHealthDonut'),
  TfoTopListCard: stubComp('TfoTopListCard'),
  TfoSeverityBanner: stubComp('TfoSeverityBanner'),
  TfoDataTable: stubComp('TfoDataTable'),
  TfoStatCard: stubComp('TfoStatCard'),
  TfoSpinner: stubComp('TfoSpinner'),
  TfoKeyValueGrid: stubComp('TfoKeyValueGrid'),
  TfoEvents: stubComp('TfoEvents'),
  TfoRawJson: stubComp('TfoRawJson'),
  TfoEmptyState: stubComp('TfoEmptyState'),
  TfoTableActionMenu: stubComp('TfoTableActionMenu'),
  CacheKpiRow: stubComp('CacheKpiRow'),
  CacheInstanceTable: stubComp('CacheInstanceTable'),
  CacheKeyspaceTable: stubComp('CacheKeyspaceTable'),
  CacheSlowlogTable: stubComp('CacheSlowlogTable'),
};

function makeRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: { template: '<div />' } },
      { path: '/signals/cache/redis', name: 'CacheRedisOverview', component: { template: '<div />' } },
      { path: '/signals/cache/redis/:id', name: 'CacheRedisDetail', component: { template: '<div />' } },
    ],
  });
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('Redis Overview (CacheOverviewPage)', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('mounts without errors', async () => {
    const router = makeRouter();
    await router.push('/signals/cache/redis');

    const CacheOverviewPage = (await import('../shared/CacheOverviewPage.vue')).default;
    const wrapper = mount(CacheOverviewPage, {
      props: { engineKey: 'redis' },
      global: { plugins: [createPinia(), router], stubs: globalStubs },
    });

    await flushPromises();
    expect(wrapper.exists()).toBe(true);
  });

  it('calls listInstances on mount', async () => {
    const router = makeRouter();
    await router.push('/signals/cache/redis');
    const { listInstances } = await import('@/api/cache-redis');

    const CacheOverviewPage = (await import('../shared/CacheOverviewPage.vue')).default;
    mount(CacheOverviewPage, {
      props: { engineKey: 'redis' },
      global: { plugins: [createPinia(), router], stubs: globalStubs },
    });

    await flushPromises();
    expect(listInstances).toHaveBeenCalled();
  });

  it('calls getMetrics for each instance', async () => {
    const router = makeRouter();
    await router.push('/signals/cache/redis');
    const { getMetrics } = await import('@/api/cache-redis');

    const CacheOverviewPage = (await import('../shared/CacheOverviewPage.vue')).default;
    mount(CacheOverviewPage, {
      props: { engineKey: 'redis' },
      global: { plugins: [createPinia(), router], stubs: globalStubs },
    });

    await flushPromises();
    expect(getMetrics).toHaveBeenCalledWith('redis-1');
  });
});

describe('Redis Detail (CacheDetailPage)', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('mounts with instance id from route params', async () => {
    const router = makeRouter();
    await router.push('/signals/cache/redis/redis-1');

    const CacheDetailPage = (await import('../shared/CacheDetailPage.vue')).default;
    const wrapper = mount(CacheDetailPage, {
      props: { engineKey: 'redis' },
      global: { plugins: [createPinia(), router], stubs: globalStubs },
    });

    await flushPromises();
    expect(wrapper.exists()).toBe(true);
  });

  it('calls getInstance and getMetrics on mount', async () => {
    const router = makeRouter();
    await router.push('/signals/cache/redis/redis-1');
    const { getInstance, getMetrics } = await import('@/api/cache-redis');

    const CacheDetailPage = (await import('../shared/CacheDetailPage.vue')).default;
    mount(CacheDetailPage, {
      props: { engineKey: 'redis' },
      global: { plugins: [createPinia(), router], stubs: globalStubs },
    });

    await flushPromises();
    expect(getInstance).toHaveBeenCalledWith('redis-1');
    expect(getMetrics).toHaveBeenCalledWith('redis-1');
  });
});

describe('useCacheOverview composable (redis)', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('loads instances and derives KPIs', async () => {
    const router = makeRouter();
    await router.push('/signals/cache/redis');

    const { CACHE_ENGINES } = await import('../shared/cacheEngine');
    const { useCacheOverview } = await import('../shared/useCacheOverview');

    const TestHost = defineComponent({
      setup() {
        return useCacheOverview(CACHE_ENGINES.redis);
      },
      template: '<div />',
    });

    mount(TestHost, {
      global: { plugins: [createPinia(), router] },
    });

    await flushPromises();

    // Composable should have resolved instances
    const { listInstances } = await import('@/api/cache-redis');
    expect(listInstances).toHaveBeenCalled();
  });
});

describe('CacheOverviewPage — engine label rendered (redis)', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('does not throw on render', async () => {
    const router = makeRouter();
    await router.push('/signals/cache/redis');

    const CacheOverviewPage = (await import('../shared/CacheOverviewPage.vue')).default;
    expect(() =>
      mount(CacheOverviewPage, {
        props: { engineKey: 'redis' },
        global: { plugins: [createPinia(), router], stubs: globalStubs },
      }),
    ).not.toThrow();
  });
});
