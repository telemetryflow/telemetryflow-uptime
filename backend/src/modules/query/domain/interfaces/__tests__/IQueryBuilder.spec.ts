/**
 * IQueryBuilder.ts exports pure TypeScript interfaces and a LabelMatcher interface.
 * There is no concrete class to instantiate. These tests verify that a minimal
 * concrete implementation can satisfy the IQueryBuilder contract and that the
 * LabelMatcher interface holds the expected field types.
 */
import type {
  IQueryBuilder,
  ITimeSeriesQueryBuilder,
  QueryCondition,
  Aggregation,
  LabelMatcher,
} from '../IQueryBuilder';
import { AggregationType, FillStrategy, SortOrder, AggregationInterval } from '../../value-objects';
import { TenantContext } from '../../value-objects/TenantContext';
import { TimeRange } from '../../value-objects/TimeRange';

describe('QueryCondition interface', () => {
  it('should hold field, operator, and value', () => {
    const cond: QueryCondition = {
      field: 'service_name',
      operator: '=',
      value: 'auth-service',
    };
    expect(cond.field).toBe('service_name');
    expect(cond.operator).toBe('=');
    expect(cond.value).toBe('auth-service');
    expect(cond.logicalOperator).toBeUndefined();
  });

  it('should support all operator literals', () => {
    const operators: QueryCondition['operator'][] = [
      '=', '!=', '>', '<', '>=', '<=',
      'LIKE', 'NOT LIKE', 'ILIKE',
      'IN', 'NOT IN', 'REGEX', 'NOT REGEX',
    ];
    operators.forEach((op) => {
      const cond: QueryCondition = { field: 'f', operator: op, value: 'v' };
      expect(cond.operator).toBe(op);
    });
  });

  it('should accept AND/OR logical operator', () => {
    const cond: QueryCondition = {
      field: 'env',
      operator: '=',
      value: 'prod',
      logicalOperator: 'OR',
    };
    expect(cond.logicalOperator).toBe('OR');
  });
});

describe('Aggregation interface', () => {
  it('should require type and field with optional alias', () => {
    const agg: Aggregation = {
      type: AggregationType.AVG,
      field: 'value',
    };
    expect(agg.type).toBe('avg');
    expect(agg.field).toBe('value');
    expect(agg.alias).toBeUndefined();
  });

  it('should accept an alias', () => {
    const agg: Aggregation = {
      type: AggregationType.COUNT,
      field: '*',
      alias: 'total',
    };
    expect(agg.alias).toBe('total');
  });
});

describe('LabelMatcher interface', () => {
  it('should hold name, value, and type', () => {
    const matcher: LabelMatcher = { name: 'env', value: 'prod', type: 'eq' };
    expect(matcher.name).toBe('env');
    expect(matcher.value).toBe('prod');
    expect(matcher.type).toBe('eq');
  });

  it('should accept all matcher types', () => {
    const types: LabelMatcher['type'][] = ['eq', 'neq', 'regex', 'nregex'];
    types.forEach((t) => {
      const m: LabelMatcher = { name: 'n', value: 'v', type: t };
      expect(m.type).toBe(t);
    });
  });
});

describe('IQueryBuilder contract (stub implementation)', () => {
  /**
   * A minimal stub that satisfies IQueryBuilder so we can verify the interface
   * methods exist and have the correct arity without touching real infrastructure.
   */
  class StubQueryBuilder implements IQueryBuilder<string, string[]> {
    private _built = '';

    select(...fields: string[]) { this._built += `SELECT ${fields.join(',')}`; return this; }
    where(c: QueryCondition)    { this._built += ` WHERE ${c.field}`; return this; }
    andWhere(c: QueryCondition) { this._built += ` AND ${c.field}`;   return this; }
    orWhere(c: QueryCondition)  { this._built += ` OR ${c.field}`;    return this; }
    orderBy(f: string, o: SortOrder) { this._built += ` ORDER BY ${f} ${o}`; return this; }
    limit(n: number)            { this._built += ` LIMIT ${n}`;  return this; }
    offset(n: number)           { this._built += ` OFFSET ${n}`; return this; }
    groupBy(...fields: string[]) { this._built += ` GROUP BY ${fields.join(',')}`; return this; }
    aggregate(t: AggregationType, f: string, alias?: string) {
      this._built += ` AGG ${t}(${f})${alias ? ' AS ' + alias : ''}`;
      return this;
    }
    timeRange(_r: TimeRange)    { return this; }
    tenantContext(_c: TenantContext) { return this; }
    build()   { return this._built; }
    execute() { return Promise.resolve([this._built]); }
  }

  it('should support a fluent chain and return `this`', () => {
    const builder = new StubQueryBuilder();
    const chain = builder
      .select('field_a', 'field_b')
      .where({ field: 'env', operator: '=', value: 'prod' });

    expect(chain).toBe(builder);
  });

  it('build() should accumulate the query string', () => {
    const builder = new StubQueryBuilder();
    builder.select('metric_name').limit(100);
    const query = builder.build();
    expect(query).toContain('SELECT metric_name');
    expect(query).toContain('LIMIT 100');
  });

  it('execute() should return a resolved promise', async () => {
    const builder = new StubQueryBuilder();
    builder.select('*');
    const result = await builder.execute();
    expect(Array.isArray(result)).toBe(true);
  });

  it('should chain multiple where conditions', () => {
    const builder = new StubQueryBuilder();
    builder
      .where({ field: 'env', operator: '=', value: 'prod' })
      .andWhere({ field: 'status', operator: '!=', value: 'error' })
      .orWhere({ field: 'region', operator: '=', value: 'us-east-1' });

    const built = builder.build();
    expect(built).toContain('WHERE env');
    expect(built).toContain('AND status');
    expect(built).toContain('OR region');
  });

  it('orderBy should include field and direction', () => {
    const builder = new StubQueryBuilder();
    builder.orderBy('timestamp', SortOrder.DESC);
    expect(builder.build()).toContain('ORDER BY timestamp DESC');
  });
});

describe('ITimeSeriesQueryBuilder additional methods (stub)', () => {
  class StubTimeSeriesBuilder implements ITimeSeriesQueryBuilder<string, string[]> {
    select(..._f: string[])           { return this; }
    where(_c: QueryCondition)         { return this; }
    andWhere(_c: QueryCondition)      { return this; }
    orWhere(_c: QueryCondition)       { return this; }
    orderBy(_f: string, _o: SortOrder) { return this; }
    limit(_n: number)                 { return this; }
    offset(_n: number)                { return this; }
    groupBy(..._f: string[])          { return this; }
    aggregate(_t: AggregationType, _f: string, _a?: string) { return this; }
    timeRange(_r: TimeRange)          { return this; }
    tenantContext(_c: TenantContext)  { return this; }
    build()   { return 'ts-query'; }
    execute() { return Promise.resolve(['result']); }
    interval(_i: AggregationInterval)     { return this; }
    fill(_s: FillStrategy)                { return this; }
    rate(_f: string)                      { return this; }
    increase(_f: string)                  { return this; }
    histogram(_f: string, _b: number[])   { return this; }
    percentile(_f: string, _p: number[])  { return this; }
    rollup(_a: AggregationType)           { return this; }
  }

  it('should chain time-series specific methods and return this', () => {
    const builder = new StubTimeSeriesBuilder();
    const chain = builder
      .interval(AggregationInterval.ONE_MINUTE)
      .fill(FillStrategy.ZERO)
      .rate('value')
      .increase('counter')
      .rollup(AggregationType.SUM);

    expect(chain).toBe(builder);
  });

  it('should chain histogram and percentile', () => {
    const builder = new StubTimeSeriesBuilder();
    const chain = builder
      .histogram('value', [0.5, 0.95, 0.99])
      .percentile('duration_ms', [50, 95, 99]);
    expect(chain).toBe(builder);
  });
});
