import { PromqlParser } from '../PromqlParser';
import {
  FetchNode,
  ConditionNode,
  TfqlAstNode,
} from '../../../domain/types/ast-nodes.types';

describe('PromqlParser', () => {
  const asFetch = (node: TfqlAstNode): FetchNode => {
    if (node.type !== 'FETCH') {
      throw new Error(`Expected a FETCH node, got ${node.type}`);
    }
    return node;
  };

  const parse = (query: string): FetchNode => asFetch(new PromqlParser().parse(query));

  const fields = (node: FetchNode): string[] =>
    (node.filter?.conditions ?? []).map((c) =>
      c.type === 'CONDITION' ? c.field : '',
    );

  const conditionFor = (node: FetchNode, field: string): ConditionNode => {
    const match = (node.filter?.conditions ?? []).find(
      (c): c is ConditionNode => c.type === 'CONDITION' && c.field === field,
    );
    if (!match) {
      throw new Error(`Expected a CONDITION for field "${field}"`);
    }
    return match;
  };

  it('parses a basic instant vector into a metrics FetchNode', () => {
    // Act
    const ast = parse('http_requests_total{job="api"}');

    // Assert
    expect(ast.type).toBe('FETCH');
    expect(ast.target).toBe('metrics');
    expect(conditionFor(ast, 'metric_name').value).toBe('http_requests_total');
    // job maps to canonical service_name
    expect(conditionFor(ast, 'service_name').value).toBe('api');
  });

  it('maps a __name__ label matcher to metric_name (not labels.__name__)', () => {
    // Act
    const ast = parse('{__name__="up", instance="node-1"}');

    // Assert — bare selector with no leading metric name
    expect(fields(ast)).not.toContain('labels.__name__');
    expect(conditionFor(ast, 'metric_name').value).toBe('up');
    expect(conditionFor(ast, 'instance').value).toBe('node-1');
  });

  it('maps =~ to a REGEX condition', () => {
    // Act
    const ast = parse('http_requests_total{job=~"api|web"}');

    // Assert
    expect(conditionFor(ast, 'service_name').operator).toBe('REGEX');
  });

  it('parses the idiomatic `<agg> by (labels) (vector)` form', () => {
    // Act
    const ast = parse('sum by (job) (rate(http_requests_total[5m]))');

    // Assert — the metric filter survives (not mis-parsed as a metric named "sum")
    expect(conditionFor(ast, 'metric_name').value).toBe('http_requests_total');
    expect(ast.aggregation?.function).toBe('sum');
    expect(ast.groupBy?.fields).toEqual(['job']);
  });

  it('parses the trailing `<agg>(vector) by (labels)` form equivalently', () => {
    // Act
    const ast = parse('sum(rate(http_requests_total[5m])) by (job)');

    // Assert
    expect(conditionFor(ast, 'metric_name').value).toBe('http_requests_total');
    expect(ast.aggregation?.function).toBe('sum');
    expect(ast.groupBy?.fields).toEqual(['job']);
  });

  it('does not throw on an `offset` modifier', () => {
    // Act / Assert — offset is parsed and discarded, not a hard error
    expect(() =>
      parse('rate(http_requests_total[5m] offset 1h)'),
    ).not.toThrow();
    const ast = parse('rate(http_requests_total[5m] offset 1h)');
    expect(conditionFor(ast, 'metric_name').value).toBe('http_requests_total');
  });

  it('does not throw on an `@` modifier', () => {
    // Act / Assert
    expect(() =>
      parse('http_requests_total @ end()'),
    ).not.toThrow();
    expect(() =>
      parse('http_requests_total @ 1609746000'),
    ).not.toThrow();
  });

  it('accepts a subquery range selector and uses the outer window', () => {
    // Act — `[5m:1m]` previously threw in parseDuration
    const ast = parse('rate(http_requests_total[5m:1m])');

    // Assert — the 5m window drives the time range
    expect(ast.timeRange?.from).toMatchObject({ value: 5, unit: 'm' });
  });

  it('maps the *_over_time family to its scalar aggregation', () => {
    // Act
    const ast = parse('avg_over_time(cpu_usage[5m])');

    // Assert — previously dropped silently (null)
    expect(ast.aggregation?.function).toBe('avg');
  });
});
