/**
 * signal-queries.types.ts is a pure interface file (no runtime behaviour).
 * Tests verify structural conformance: objects satisfying each interface
 * hold their fields with the expected types and optional behaviour.
 */
import type {
  MetricsQueryFilter,
  MetricsQueryOptions,
  LogsQueryFilter,
  LogsQueryOptions,
  TracesQueryFilter,
  TracesQueryOptions,
  ExemplarsQueryFilter,
  ExemplarsQueryOptions,
  CorrelationsQueryFilter,
  CorrelationsQueryOptions,
  UnifiedSearchFilter,
  UnifiedSearchOptions,
} from '../signal-queries.types';
import { AggregationType } from '../../value-objects/AggregationInterval';

describe('MetricsQueryFilter interface', () => {
  it('should allow an empty filter (all fields optional)', () => {
    const filter: MetricsQueryFilter = {};
    expect(filter.metricName).toBeUndefined();
    expect(filter.labels).toBeUndefined();
  });

  it('should accept metricName and label matchers', () => {
    const filter: MetricsQueryFilter = {
      metricName: 'http_requests_total',
      labels: { env: 'production' },
      serviceName: 'api-gateway',
    };
    expect(filter.metricName).toBe('http_requests_total');
    expect(filter.labels?.env).toBe('production');
  });

  it('should accept metricNames array', () => {
    const filter: MetricsQueryFilter = {
      metricNames: ['cpu_usage', 'memory_usage'],
    };
    expect(filter.metricNames).toHaveLength(2);
  });
});

describe('MetricsQueryOptions interface', () => {
  it('should allow all fields to be optional', () => {
    const opts: MetricsQueryOptions = {};
    expect(opts.aggregation).toBeUndefined();
    expect(opts.fill).toBeUndefined();
  });

  it('should accept aggregation and fill', () => {
    const opts: MetricsQueryOptions = {
      aggregation: AggregationType.AVG,
      fill: 'zero',
      useRollup: true,
    };
    expect(opts.aggregation).toBe('avg');
    expect(opts.fill).toBe('zero');
  });
});

describe('LogsQueryFilter interface', () => {
  it('should allow empty filter', () => {
    const filter: LogsQueryFilter = {};
    expect(filter.query).toBeUndefined();
    expect(filter.severityText).toBeUndefined();
  });

  it('should accept severity range and service name', () => {
    const filter: LogsQueryFilter = {
      severityText: 'ERROR',
      minSeverity: 9,
      maxSeverity: 17,
      serviceName: 'auth-service',
    };
    expect(filter.severityText).toBe('ERROR');
    expect(filter.minSeverity).toBe(9);
  });

  it('should accept trace correlation fields', () => {
    const filter: LogsQueryFilter = {
      traceId: 'abc123',
      spanId: 'span456',
    };
    expect(filter.traceId).toBe('abc123');
  });
});

describe('TracesQueryFilter interface', () => {
  it('should allow empty filter', () => {
    const filter: TracesQueryFilter = {};
    expect(filter.traceId).toBeUndefined();
    expect(filter.hasError).toBeUndefined();
  });

  it('should accept spanKind from the permitted union', () => {
    const filter: TracesQueryFilter = {
      spanKind: 'SERVER',
      statusCode: 'ERROR',
      hasError: true,
    };
    expect(filter.spanKind).toBe('SERVER');
    expect(filter.statusCode).toBe('ERROR');
    expect(filter.hasError).toBe(true);
  });

  it('should accept duration bounds', () => {
    const filter: TracesQueryFilter = {
      minDurationMs: 100,
      maxDurationMs: 5000,
    };
    expect(filter.minDurationMs).toBe(100);
    expect(filter.maxDurationMs).toBe(5000);
  });
});

describe('ExemplarsQueryFilter interface', () => {
  it('should require metricName (only required field)', () => {
    const filter: ExemplarsQueryFilter = { metricName: 'http_request_duration_ms' };
    expect(filter.metricName).toBe('http_request_duration_ms');
    expect(filter.traceId).toBeUndefined();
  });

  it('should accept value bounds and labels', () => {
    const filter: ExemplarsQueryFilter = {
      metricName: 'http_request_duration_ms',
      minValue: 100,
      maxValue: 5000,
      labels: { env: 'prod' },
    };
    expect(filter.minValue).toBe(100);
  });
});

describe('CorrelationsQueryFilter interface', () => {
  it('should allow empty filter (all optional)', () => {
    const filter: CorrelationsQueryFilter = {};
    expect(filter.traceId).toBeUndefined();
    expect(filter.correlationType).toBeUndefined();
  });

  it('should accept correlationType from the union', () => {
    const filter: CorrelationsQueryFilter = { correlationType: 'trace_log' };
    expect(['trace_log', 'trace_metric', 'log_metric', 'all']).toContain(filter.correlationType);
  });
});

describe('UnifiedSearchFilter interface', () => {
  it('should require query field', () => {
    const filter: UnifiedSearchFilter = { query: 'error 500' };
    expect(filter.query).toBe('error 500');
  });

  it('should accept optional signalTypes restriction', () => {
    const filter: UnifiedSearchFilter = {
      query: 'timeout',
      signalTypes: ['logs', 'traces'],
      serviceName: 'api-gateway',
    };
    expect(filter.signalTypes).toContain('logs');
    expect(filter.signalTypes).toContain('traces');
  });
});
