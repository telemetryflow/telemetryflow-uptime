/**
 * ast-nodes.types.ts — mostly interfaces, but also exports structural type definitions
 * that shape the TFQL AST. Tests verify that objects conforming to the interfaces
 * satisfy the expected structure and that the union discriminant works correctly.
 */
import type {
  FetchNode,
  CorrelateNode,
  SubqueryNode,
  ConditionNode,
  FilterNode,
  AggregationNode,
  IntervalNode,
  GroupByNode,
  OrderByNode,
  LimitNode,
  OffsetNode,
  TimeRangeNode,
  RelativeTime,
  AbsoluteTime,
  PromqlInstantVector,
  PromqlRangeVector,
  PromqlAggregation,
  ElasticBoolQuery,
  ElasticTermQuery,
  ElasticRangeQuery,
  ParsedQuery,
} from '../ast-nodes.types';
import { SortOrder } from '../../value-objects/AggregationInterval';

describe('RelativeTime / AbsoluteTime discriminated union', () => {
  it('RelativeTime should have type "relative" and a unit', () => {
    const rel: RelativeTime = { type: 'relative', value: 5, unit: 'm' };
    expect(rel.type).toBe('relative');
    expect(rel.unit).toBe('m');
  });

  it('AbsoluteTime should have type "absolute" and a Date value', () => {
    const abs: AbsoluteTime = { type: 'absolute', value: new Date('2026-01-01') };
    expect(abs.type).toBe('absolute');
    expect(abs.value).toBeInstanceOf(Date);
  });
});

describe('TimeRangeNode', () => {
  it('should have type TIMERANGE with from and to TimeValues', () => {
    const node: TimeRangeNode = {
      type: 'TIMERANGE',
      from: { type: 'relative', value: 1, unit: 'h' },
      to:   { type: 'absolute', value: new Date() },
    };
    expect(node.type).toBe('TIMERANGE');
  });
});

describe('ConditionNode', () => {
  it('should hold field, operator, and value', () => {
    const cond: ConditionNode = {
      type: 'CONDITION',
      field: 'service_name',
      operator: '=',
      value: 'auth-service',
    };
    expect(cond.type).toBe('CONDITION');
    expect(cond.field).toBe('service_name');
    expect(cond.operator).toBe('=');
  });

  it('should support negated flag', () => {
    const cond: ConditionNode = {
      type: 'CONDITION',
      field: 'status',
      operator: 'IN',
      value: ['error', 'timeout'],
      negated: true,
    };
    expect(cond.negated).toBe(true);
  });
});

describe('FilterNode', () => {
  it('should combine conditions with a logical operator', () => {
    const filter: FilterNode = {
      type: 'FILTER',
      logicalOperator: 'AND',
      conditions: [
        { type: 'CONDITION', field: 'env', operator: '=', value: 'prod' },
        { type: 'CONDITION', field: 'status', operator: '!=', value: 'ok' },
      ],
    };
    expect(filter.type).toBe('FILTER');
    expect(filter.logicalOperator).toBe('AND');
    expect(filter.conditions).toHaveLength(2);
  });
});

describe('AggregationNode', () => {
  it('should hold function, field, and optional alias', () => {
    const agg: AggregationNode = {
      type: 'AGGREGATION',
      function: 'avg',
      field: 'value',
      alias: 'avg_value',
    };
    expect(agg.function).toBe('avg');
    expect(agg.alias).toBe('avg_value');
  });
});

describe('FetchNode', () => {
  it('should be a minimal valid FETCH node', () => {
    const node: FetchNode = {
      type: 'FETCH',
      target: 'metrics',
    };
    expect(node.type).toBe('FETCH');
    expect(node.target).toBe('metrics');
    expect(node.filter).toBeUndefined();
  });

  it('should accept all optional clauses', () => {
    const node: FetchNode = {
      type: 'FETCH',
      target: 'logs',
      fields: ['timestamp', 'body', 'severity_text'],
      filter: { type: 'FILTER', logicalOperator: 'AND', conditions: [] },
      limit: { type: 'LIMIT', value: 100 },
      offset: { type: 'OFFSET', value: 0 },
      orderBy: {
        type: 'ORDER_BY',
        clauses: [{ field: 'timestamp', order: SortOrder.DESC }],
      },
    };
    expect(node.fields).toContain('body');
    expect(node.limit?.value).toBe(100);
    expect(node.orderBy?.clauses[0].order).toBe('DESC');
  });
});

describe('CorrelateNode', () => {
  const makeFetch = (target: 'metrics' | 'logs'): FetchNode => ({ type: 'FETCH', target });

  it('should combine two FetchNodes with a join field', () => {
    const node: CorrelateNode = {
      type: 'CORRELATE',
      left: makeFetch('metrics'),
      right: makeFetch('logs'),
      joinField: 'trace_id',
      joinType: 'INNER',
    };
    expect(node.type).toBe('CORRELATE');
    expect(node.joinField).toBe('trace_id');
    expect(node.joinType).toBe('INNER');
  });
});

describe('SubqueryNode', () => {
  it('should wrap a FetchNode with an alias', () => {
    const node: SubqueryNode = {
      type: 'SUBQUERY',
      query: { type: 'FETCH', target: 'traces' },
      alias: 'recent_traces',
    };
    expect(node.type).toBe('SUBQUERY');
    expect(node.alias).toBe('recent_traces');
  });
});

describe('PromQL AST nodes', () => {
  it('PromqlInstantVector should hold metricName and labelMatchers', () => {
    const node: PromqlInstantVector = {
      type: 'PROMQL_INSTANT_VECTOR',
      metricName: 'http_requests_total',
      labelMatchers: [{ name: 'env', operator: '=', value: 'prod' }],
    };
    expect(node.type).toBe('PROMQL_INSTANT_VECTOR');
    expect(node.labelMatchers[0].operator).toBe('=');
  });

  it('PromqlRangeVector should include a range string', () => {
    const node: PromqlRangeVector = {
      type: 'PROMQL_RANGE_VECTOR',
      metricName: 'http_requests_total',
      labelMatchers: [],
      range: '5m',
    };
    expect(node.range).toBe('5m');
  });
});

describe('Elasticsearch query nodes', () => {
  it('ElasticTermQuery should hold field and value', () => {
    const node: ElasticTermQuery = {
      type: 'ELASTIC_TERM',
      field: 'status',
      value: 'error',
    };
    expect(node.type).toBe('ELASTIC_TERM');
    expect(node.value).toBe('error');
  });

  it('ElasticRangeQuery should support gte/lte bounds', () => {
    const node: ElasticRangeQuery = {
      type: 'ELASTIC_RANGE',
      field: 'timestamp',
      gte: '2026-01-01',
      lte: '2026-01-02',
    };
    expect(node.gte).toBe('2026-01-01');
  });

  it('ElasticBoolQuery should accept must, should, mustNot clauses', () => {
    const node: ElasticBoolQuery = {
      type: 'ELASTIC_BOOL',
      must: [{ type: 'ELASTIC_TERM', field: 'env', value: 'prod' }],
      should: [],
      mustNot: [],
    };
    expect(node.must).toHaveLength(1);
  });
});

describe('ParsedQuery', () => {
  it('should capture dialect, ast reference, and raw query string', () => {
    const parsed: ParsedQuery = {
      dialect: 'tfql',
      ast: { type: 'FETCH', target: 'metrics' } as FetchNode,
      raw: 'FETCH metrics TIMERANGE LAST 1h',
    };
    expect(parsed.dialect).toBe('tfql');
    expect(parsed.raw).toContain('FETCH');
  });
});
