/**
 * common.types.ts is a pure TypeScript interface file with no runtime behaviour.
 * These tests exercise structural conformance by creating objects that satisfy
 * each exported interface and asserting shape and field behaviour at runtime.
 */
import type {
  PaginationOptions,
  BaseQueryInput,
  TimeRangeQueryInput,
  TenantQueryInput,
  FullQueryInput,
  QueryStatistics,
  MetricNamesResult,
  LabelValuesResult,
  ServiceNamesResult,
  ServiceDependency,
  ServiceHealth,
  InfraHealth,
  K8sResourceCounts,
} from '../common.types';

describe('PaginationOptions interface', () => {
  it('should allow all fields to be optional', () => {
    const opts: PaginationOptions = {};
    expect(opts.page).toBeUndefined();
    expect(opts.limit).toBeUndefined();
    expect(opts.offset).toBeUndefined();
  });

  it('should accept numeric page, limit, offset values', () => {
    const opts: PaginationOptions = { page: 2, limit: 50, offset: 50 };
    expect(opts.page).toBe(2);
    expect(opts.limit).toBe(50);
    expect(opts.offset).toBe(50);
  });
});

describe('TimeRangeQueryInput interface', () => {
  it('should accept Date objects for from and to', () => {
    const input: TimeRangeQueryInput = {
      from: new Date('2026-01-01T00:00:00.000Z'),
      to:   new Date('2026-01-01T01:00:00.000Z'),
    };
    expect(input.from).toBeInstanceOf(Date);
    expect(input.to).toBeInstanceOf(Date);
  });

  it('should accept ISO string values for from and to', () => {
    const input: TimeRangeQueryInput = {
      from: '2026-01-01T00:00:00.000Z',
      to:   '2026-01-01T01:00:00.000Z',
    };
    expect(typeof input.from).toBe('string');
    expect(typeof input.to).toBe('string');
  });
});

describe('QueryStatistics interface', () => {
  it('should have required rowsRead, bytesRead, and executionTimeMs', () => {
    const stats: QueryStatistics = {
      rowsRead: 1000,
      bytesRead: 204800,
      executionTimeMs: 120,
    };
    expect(stats.rowsRead).toBe(1000);
    expect(stats.bytesRead).toBe(204800);
    expect(stats.executionTimeMs).toBe(120);
    expect(stats.memoryUsed).toBeUndefined();
  });
});

describe('MetricNamesResult interface', () => {
  it('should hold names array and total count', () => {
    const result: MetricNamesResult = {
      names: ['http_requests_total', 'cpu_usage'],
      total: 2,
    };
    expect(result.names).toHaveLength(2);
    expect(result.total).toBe(2);
  });
});

describe('LabelValuesResult interface', () => {
  it('should hold label name, values array, and total', () => {
    const result: LabelValuesResult = {
      label: 'service',
      values: ['api', 'frontend'],
      total: 2,
    };
    expect(result.label).toBe('service');
    expect(result.values).toContain('api');
    expect(result.total).toBe(2);
  });
});

describe('ServiceHealth interface', () => {
  it('should have all required fields with correct status union', () => {
    const health: ServiceHealth = {
      serviceName: 'auth-service',
      requestRate: 150,
      errorRate: 0.5,
      latencyP50: 12,
      latencyP95: 45,
      latencyP99: 80,
      status: 'healthy',
    };
    expect(['healthy', 'degraded', 'unhealthy']).toContain(health.status);
    expect(health.serviceName).toBe('auth-service');
  });
});

describe('ServiceDependency interface', () => {
  it('should capture source, target, and performance metrics', () => {
    const dep: ServiceDependency = {
      source: 'api-gateway',
      target: 'auth-service',
      callCount: 5000,
      errorCount: 10,
      avgDurationMs: 15,
      p99DurationMs: 120,
    };
    expect(dep.source).toBe('api-gateway');
    expect(dep.target).toBe('auth-service');
    expect(dep.p99DurationMs).toBe(120);
  });
});

describe('InfraHealth interface', () => {
  it('should hold resource counts and usage percentages', () => {
    const health: InfraHealth = {
      totalResources: 10,
      healthyResources: 8,
      unhealthyResources: 1,
      unknownResources: 1,
      cpuUsage: 42.5,
      memoryUsage: 67.0,
      diskUsage: 30.0,
    };
    expect(health.totalResources).toBe(health.healthyResources + health.unhealthyResources + health.unknownResources);
  });
});

describe('K8sResourceCounts interface', () => {
  it('should hold counts for all major K8s resource kinds', () => {
    const counts: K8sResourceCounts = {
      clusters: 2,
      nodes: 20,
      namespaces: 8,
      pods: 150,
      deployments: 30,
      services: 25,
      pvs: 10,
    };
    expect(counts.clusters).toBe(2);
    expect(counts.pods).toBe(150);
  });
});
