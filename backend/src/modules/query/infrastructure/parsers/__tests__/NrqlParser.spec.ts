import { NrqlParser } from '../NrqlParser';
import { FetchNode, ConditionNode } from '../../../domain/types/ast-nodes.types';
import { TfqlParseError } from '../../../domain/types/tfql.types';

describe('NrqlParser', () => {
  const firstCondition = (node: FetchNode): ConditionNode => {
    const first = node.filter?.conditions[0];
    if (!first || first.type !== 'CONDITION') {
      throw new Error('Expected a CONDITION node');
    }
    return first;
  };

  it('parses a basic SELECT ... FROM Log WHERE message LIKE into a logs FetchNode', () => {
    // Arrange
    const parser = new NrqlParser();

    // Act
    const ast = parser.parse("SELECT * FROM Log WHERE message LIKE '%timeout%'");

    // Assert
    expect(ast.type).toBe('FETCH');
    expect(ast.target).toBe('logs');
    const cond = firstCondition(ast);
    expect(cond.field).toBe('body');
    expect(cond.operator).toBe('LIKE');
    expect(cond.value).toBe('timeout');
  });

  it('maps service, level and trace fields to canonical names', () => {
    // Arrange
    const parser = new NrqlParser();

    // Act
    const ast = parser.parse(
      "SELECT * FROM Log WHERE service = 'api' AND level = 'ERROR' AND trace.id = 'abc123'",
    );

    // Assert
    const fields = ast.filter?.conditions.map((c) => (c.type === 'CONDITION' ? c.field : ''));
    expect(fields).toEqual(['service_name', 'severity_text', 'trace_id']);
  });

  it('parses the != operator', () => {
    // Arrange
    const parser = new NrqlParser();

    // Act
    const ast = parser.parse("SELECT * FROM Log WHERE level != 'DEBUG'");

    // Assert
    const cond = firstCondition(ast);
    expect(cond.field).toBe('severity_text');
    expect(cond.operator).toBe('!=');
    expect(cond.value).toBe('DEBUG');
  });

  it('parses IN (...) into an IN operator with a string array value', () => {
    // Arrange
    const parser = new NrqlParser();

    // Act
    const ast = parser.parse("SELECT * FROM Log WHERE level IN ('ERROR', 'WARN')");

    // Assert
    const cond = firstCondition(ast);
    expect(cond.operator).toBe('IN');
    expect(cond.value).toEqual(['ERROR', 'WARN']);
  });

  it('parses LIMIT 50 into a LimitNode', () => {
    // Arrange
    const parser = new NrqlParser();

    // Act
    const ast = parser.parse("SELECT * FROM Log WHERE service = 'api' SINCE 1 hour ago LIMIT 50");

    // Assert
    expect(ast.limit).toEqual({ type: 'LIMIT', value: 50 });
  });

  it('sets logicalOperator to OR when OR is present, keeping flat conditions', () => {
    // Arrange
    const parser = new NrqlParser();

    // Act
    const ast = parser.parse("SELECT * FROM Log WHERE level = 'ERROR' OR level = 'FATAL'");

    // Assert
    expect(ast.filter?.logicalOperator).toBe('OR');
    expect(ast.filter?.conditions).toHaveLength(2);
  });

  it('maps RLIKE / =~ to the REGEX operator', () => {
    // Arrange
    const parser = new NrqlParser();

    // Act
    const rlike = parser.parse("SELECT * FROM Log WHERE message RLIKE 'err.*'");
    const tilde = parser.parse("SELECT * FROM Log WHERE message =~ 'err.*'");

    // Assert
    expect(firstCondition(rlike).operator).toBe('REGEX');
    expect(firstCondition(tilde).operator).toBe('REGEX');
  });

  it('throws TfqlParseError on malformed input missing FROM', () => {
    // Arrange
    const parser = new NrqlParser();

    // Act & Assert
    expect(() => parser.parse('SELECT * WHERE message LIKE "x"')).toThrow(TfqlParseError);
  });
});
