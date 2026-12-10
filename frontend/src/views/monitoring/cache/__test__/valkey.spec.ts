/**
 * Unit tests: Cache Monitoring — Valkey
 *
 * Covers the Valkey overview and detail pages plus shared composable
 * behavior (statusVariant, formatBytes, cacheCharts helpers).
 * All Tfo platform components are stubbed; config.useMock forced false.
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
  id: 'valkey-1',
  name: 'valkey-prod',
  displayName: 'Production Valkey',
  type: 'valkey',
  host: 'valkey.internal',
  port: 6379,
  version: '8.0.0',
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

vi.mock('@/api/cache-valkey', () => ({
  listInstances: vi.fn().mockResolvedValue([mockInstance]),
  getInstance: vi.fn().mockResolvedValue(mockInstance),
  getMetrics: vi.fn().mockResolvedValue(mockMetrics),
  ENDPOINTS: { LIST: '/cache-monitoring/valkey' },
}));

vi.mock('@/api/cache-redis', () => ({
  listInstances: vi.fn().mockResolvedValue([]),
  getInstance: vi.fn().mockResolvedValue(null),
  getMetrics: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/api/cache-memcache', () => ({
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
      { path: '/signals/cache/valkey', name: 'CacheValkeyOverview', component: { template: '<div />' } },
      { path: '/signals/cache/valkey/:id', name: 'CacheValkeyDetail', component: { template: '<div />' } },
    ],
  });
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('Valkey Overview', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('mounts without errors', async () => {
    const router = makeRouter();
    await router.push('/signals/cache/valkey');

    const CacheOverviewPage = (await import('../shared/CacheOverviewPage.vue')).default;
    const wrapper = mount(CacheOverviewPage, {
      props: { engineKey: 'valkey' },
      global: { plugins: [createPinia(), router], stubs: globalStubs },
    });

    await flushPromises();
    expect(wrapper.exists()).toBe(true);
  });

  it('calls Valkey listInstances on mount', async () => {
    const router = makeRouter();
    await router.push('/signals/cache/valkey');
    const { listInstances } = await import('@/api/cache-valkey');

    const CacheOverviewPage = (await import('../shared/CacheOverviewPage.vue')).default;
    mount(CacheOverviewPage, {
      props: { engineKey: 'valkey' },
      global: { plugins: [createPinia(), router], stubs: globalStubs },
    });

    await flushPromises();
    expect(listInstances).toHaveBeenCalled();
  });

  it('calls getMetrics for discovered valkey instance', async () => {
    const router = makeRouter();
    await router.push('/signals/cache/valkey');
    const { getMetrics } = await import('@/api/cache-valkey');

    const CacheOverviewPage = (await import('../shared/CacheOverviewPage.vue')).default;
    mount(CacheOverviewPage, {
      props: { engineKey: 'valkey' },
      global: { plugins: [createPinia(), router], stubs: globalStubs },
    });

    await flushPromises();
    expect(getMetrics).toHaveBeenCalledWith('valkey-1');
  });
});

describe('Valkey Detail', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('mounts with valkey-1 instance', async () => {
    const router = makeRouter();
    await router.push('/signals/cache/valkey/valkey-1');

    const CacheDetailPage = (await import('../shared/CacheDetailPage.vue')).default;
    const wrapper = mount(CacheDetailPage, {
      props: { engineKey: 'valkey' },
      global: { plugins: [createPinia(), router], stubs: globalStubs },
    });

    await flushPromises();
    expect(wrapper.exists()).toBe(true);
  });

  it('fetches instance and metrics on mount', async () => {
    const router = makeRouter();
    await router.push('/signals/cache/valkey/valkey-1');
    const { getInstance, getMetrics } = await import('@/api/cache-valkey');

    const CacheDetailPage = (await import('../shared/CacheDetailPage.vue')).default;
    mount(CacheDetailPage, {
      props: { engineKey: 'valkey' },
      global: { plugins: [createPinia(), router], stubs: globalStubs },
    });

    await flushPromises();
    expect(getInstance).toHaveBeenCalledWith('valkey-1');
    expect(getMetrics).toHaveBeenCalledWith('valkey-1');
  });
});

describe('Engine config — Valkey', () => {
  it('uses same metric keys as Redis (compatible drop-in)', async () => {
    const { CACHE_ENGINES } = await import('../shared/cacheEngine');
    const valkey = CACHE_ENGINES.valkey;
    const redis = CACHE_ENGINES.redis;
    expect(valkey.metricKeys).toEqual(redis.metricKeys);
  });

  it('detail route name is CacheValkeyDetail', async () => {
    const { CACHE_ENGINES } = await import('../shared/cacheEngine');
    expect(CACHE_ENGINES.valkey.detailRouteName).toBe('CacheValkeyDetail');
  });
});

describe('statusVariant helper', () => {
  it('returns success for healthy', async () => {
    const { statusVariant } = await import('../shared/cacheEngine');
    expect(statusVariant('healthy')).toBe('success');
  });

  it('returns warning for degraded', async () => {
    const { statusVariant } = await import('../shared/cacheEngine');
    expect(statusVariant('degraded')).toBe('warning');
  });

  it('returns error for unreachable', async () => {
    const { statusVariant } = await import('../shared/cacheEngine');
    expect(statusVariant('unreachable')).toBe('error');
  });

  it('returns default for unknown status', async () => {
    const { statusVariant } = await import('../shared/cacheEngine');
    expect(statusVariant('unknown')).toBe('default');
  });
});

describe('cacheCharts helpers', () => {
  it('formatBytes returns human-readable strings', async () => {
    const { formatBytes } = await import('../shared/cacheCharts');
    expect(formatBytes(0)).toMatch(/0/);
    expect(formatBytes(1024)).toMatch(/kb|KB|1/i);
    expect(formatBytes(1024 * 1024)).toMatch(/mb|MB/i);
  });

  it('formatCompact rounds large numbers', async () => {
    const { formatCompact } = await import('../shared/cacheCharts');
    expect(formatCompact(0)).toMatch(/0/);
    expect(typeof formatCompact(1_000_000)).toBe('string');
  });

  it('toPoints converts MetricSeries to [timestamp, value] pairs', async () => {
    const { toPoints } = await import('../shared/cacheCharts');
    const series = [
      { timestamp: '2024-01-01T00:00:00.000Z', metric_name: 'x', avg: 42, min: 40, max: 44 },
    ];
    const pts = toPoints(series);
    expect(pts).toHaveLength(1);
    expect(pts[0][1]).toBe(42);
  });

  it('toPoints returns empty array for undefined input', async () => {
    const { toPoints } = await import('../shared/cacheCharts');
    expect(toPoints(undefined as never)).toEqual([]);
  });
});

describe('useCacheInventory helpers', () => {
  it('parseMaxMemory parses gb correctly', async () => {
    const { parseMaxMemory } = await import('../inventory/useCacheInventory');
    expect(parseMaxMemory('4gb')).toBe(4 * 1024 ** 3);
  });

  it('parseMaxMemory returns 0 for undefined', async () => {
    const { parseMaxMemory } = await import('../inventory/useCacheInventory');
    expect(parseMaxMemory(undefined)).toBe(0);
  });
});
