import { DatadogParser } from '../DatadogParser';
import {
  FetchNode,
  FilterNode,
  ConditionNode,
} from '../../../domain/types/ast-nodes.types';
import { TfqlParseError } from '../../../domain/types/tfql.types';

const conditionsOf = (node: FetchNode): ConditionNode[] => {
  const filter = node.filter as FilterNode;
  return filter.conditions as ConditionNode[];
};

describe('DatadogParser', () => {
  let parser: DatadogParser;

  beforeEach(() => {
    parser = new DatadogParser();
  });

  it('maps service:web to service_name equality', () => {
    // Arrange / Act
    const node = parser.parse('service:web');

    // Assert
    expect(node.type).toBe('FETCH');
    expect(node.target).toBe('logs');
    const [cond] = conditionsOf(node);
    expect(cond).toEqual({
      type: 'CONDITION',
      field: 'service_name',
      operator: '=',
      value: 'web',
    });
  });

  it('strips @ attribute prefix and maps to labels field', () => {
    // Arrange / Act
    const node = parser.parse('@http.status:500');

    // Assert
    const [cond] = conditionsOf(node);
    expect(cond.field).toBe('labels.http.status');
    expect(cond.operator).toBe('=');
    expect(cond.value).toBe(500);
  });

  it('treats -status:info as inequality on severity_text', () => {
    // Arrange / Act
    const node = parser.parse('-status:info');

    // Assert
    const [cond] = conditionsOf(node);
    expect(cond.field).toBe('severity_text');
    expect(cond.operator).toBe('!=');
    expect(cond.value).toBe('info');
  });

  it('parses a bare term as a body LIKE match', () => {
    // Arrange / Act
    const node = parser.parse('timeout');

    // Assert
    const [cond] = conditionsOf(node);
    expect(cond).toEqual({
      type: 'CONDITION',
      field: 'body',
      operator: 'LIKE',
      value: 'timeout',
    });
  });

  it('maps a wildcard value to LIKE with stars stripped', () => {
    // Arrange / Act
    const node = parser.parse('service:web*');

    // Assert
    const [cond] = conditionsOf(node);
    expect(cond.field).toBe('service_name');
    expect(cond.operator).toBe('LIKE');
    expect(cond.value).toBe('web');
  });

  it('maps status:(error OR warn) to an IN condition', () => {
    // Arrange / Act
    const node = parser.parse('status:(error OR warn)');

    // Assert
    const [cond] = conditionsOf(node);
    expect(cond.field).toBe('severity_text');
    expect(cond.operator).toBe('IN');
    expect(cond.value).toEqual(['error', 'warn']);
  });

  it('applies a leading NOT to the following clause', () => {
    // Arrange / Act
    const node = parser.parse('NOT service:web');

    // Assert
    const [cond] = conditionsOf(node);
    expect(cond.field).toBe('service_name');
    expect(cond.operator).toBe('!=');
    expect(cond.value).toBe('web');
  });

  it('combines clauses with a top-level OR', () => {
    // Arrange / Act
    const node = parser.parse('service:web OR service:api');

    // Assert
    const filter = node.filter as FilterNode;
    expect(filter.logicalOperator).toBe('OR');
    expect(filter.conditions).toHaveLength(2);
  });

  it('expands a range value into two bound conditions', () => {
    // Arrange / Act
    const node = parser.parse('@duration:[100 TO 500]');

    // Assert
    const conds = conditionsOf(node);
    expect(conds).toHaveLength(2);
    expect(conds[0]).toEqual({
      type: 'CONDITION',
      field: 'labels.duration',
      operator: '>=',
      value: 100,
    });
    expect(conds[1].operator).toBe('<=');
    expect(conds[1].value).toBe(500);
  });

  it('throws TfqlParseError on empty input', () => {
    // Arrange / Act / Assert
    expect(() => parser.parse('   ')).toThrow(TfqlParseError);
  });
});
