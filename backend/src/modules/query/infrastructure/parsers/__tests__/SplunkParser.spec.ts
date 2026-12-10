import { SplunkParser } from '../SplunkParser';
import { FetchNode, FilterNode, ConditionNode } from '../../../domain/types/ast-nodes.types';
import { TfqlParseError } from '../../../domain/types/tfql.types';

describe('SplunkParser', () => {
  const parse = (query: string): FetchNode => new SplunkParser().parse(query);

  const conditions = (node: FetchNode): ConditionNode[] =>
    ((node.filter as FilterNode)?.conditions ?? []) as ConditionNode[];

  it('maps a bare search term to a body LIKE condition', () => {
    // Arrange
    const query = 'error';

    // Act
    const node = parse(query);

    // Assert
    expect(node.target).toBe('logs');
    expect(conditions(node)).toEqual([
      { type: 'CONDITION', field: 'body', operator: 'LIKE', value: 'error' },
    ]);
  });

  it('maps key=value to labels.<key> when unmapped', () => {
    // Arrange
    const query = 'search customer=acme';

    // Act
    const node = parse(query);

    // Assert
    expect(conditions(node)).toEqual([
      { type: 'CONDITION', field: 'labels.customer', operator: '=', value: 'acme' },
    ]);
  });

  it('maps service/level/trace fields to canonical names', () => {
    // Arrange
    const query = 'service=checkout level=ERROR trace_id=abc123';

    // Act
    const node = parse(query);

    // Assert
    expect(conditions(node)).toEqual([
      { type: 'CONDITION', field: 'service_name', operator: '=', value: 'checkout' },
      { type: 'CONDITION', field: 'severity_text', operator: '=', value: 'ERROR' },
      { type: 'CONDITION', field: 'trace_id', operator: '=', value: 'abc123' },
    ]);
  });

  it('maps key!=value to the != operator', () => {
    // Arrange
    const query = 'level!=INFO';

    // Act
    const node = parse(query);

    // Assert
    expect(conditions(node)).toEqual([
      { type: 'CONDITION', field: 'severity_text', operator: '!=', value: 'INFO' },
    ]);
  });

  it('converts wildcard values to LIKE and strips the asterisks', () => {
    // Arrange
    const query = 'host=web-*';

    // Act
    const node = parse(query);

    // Assert
    expect(conditions(node)).toEqual([
      { type: 'CONDITION', field: 'host', operator: 'LIKE', value: 'web-' },
    ]);
  });

  it('maps `| head 100` to a limit node', () => {
    // Arrange
    const query = 'error | head 100';

    // Act
    const node = parse(query);

    // Assert
    expect(node.limit).toEqual({ type: 'LIMIT', value: 100 });
    expect(conditions(node)).toEqual([
      { type: 'CONDITION', field: 'body', operator: 'LIKE', value: 'error' },
    ]);
  });

  it('sets the OR logical operator when OR appears at top level', () => {
    // Arrange
    const query = 'error OR warning';

    // Act
    const node = parse(query);

    // Assert
    expect((node.filter as FilterNode).logicalOperator).toBe('OR');
    expect(conditions(node)).toEqual([
      { type: 'CONDITION', field: 'body', operator: 'LIKE', value: 'error' },
      { type: 'CONDITION', field: 'body', operator: 'LIKE', value: 'warning' },
    ]);
  });

  it('maps NOT <term> to a NOT LIKE body condition', () => {
    // Arrange
    const query = 'NOT debug';

    // Act
    const node = parse(query);

    // Assert
    expect(conditions(node)).toEqual([
      { type: 'CONDITION', field: 'body', operator: 'NOT LIKE', value: 'debug' },
    ]);
  });

  it('skips unmapped transforming commands without crashing', () => {
    // Arrange
    const query = 'error | stats count by host | head 5';

    // Act
    const node = parse(query);

    // Assert
    expect(node.limit).toEqual({ type: 'LIMIT', value: 5 });
    expect(conditions(node)).toHaveLength(1);
  });

  it('throws TfqlParseError on empty input', () => {
    // Arrange / Act / Assert
    expect(() => parse('   ')).toThrow(TfqlParseError);
  });
});
