import { KafkaqlParser } from '../KafkaqlParser';
import { FetchNode, ConditionNode } from '../../../domain/types/ast-nodes.types';
import { TfqlParseError } from '../../../domain/types/tfql.types';

describe('KafkaqlParser', () => {
  const firstCondition = (node: FetchNode): ConditionNode => {
    const cond = node.filter?.conditions[0];
    if (!cond || cond.type !== 'CONDITION') {
      throw new Error('Expected a top-level CONDITION');
    }
    return cond;
  };

  it('maps MESSAGE LIKE to body LIKE with % stripped and target logs', () => {
    // Arrange
    const parser = new KafkaqlParser();
    const query = "SELECT * FROM logs WHERE MESSAGE LIKE '%err%'";

    // Act
    const ast = parser.parse(query);

    // Assert
    expect(ast.type).toBe('FETCH');
    expect(ast.target).toBe('logs');
    expect(ast.fields).toBeUndefined();
    const cond = firstCondition(ast);
    expect(cond).toEqual({ type: 'CONDITION', field: 'body', operator: 'LIKE', value: 'err' });
  });

  it('maps SERVICE, LEVEL and TRACE_ID columns to canonical fields', () => {
    // Arrange
    const parser = new KafkaqlParser();
    const query =
      "SELECT * FROM stream WHERE SERVICE = 'api' AND LEVEL = 'ERROR' AND TRACE_ID = 'abc123'";

    // Act
    const ast = parser.parse(query);

    // Assert
    const fields = (ast.filter?.conditions as ConditionNode[]).map((c) => c.field);
    expect(fields).toEqual(['service_name', 'severity_text', 'trace_id']);
    expect(ast.filter?.logicalOperator).toBe('AND');
  });

  it('treats <> as the != operator', () => {
    // Arrange
    const parser = new KafkaqlParser();
    const query = "SELECT * FROM logs WHERE LEVEL <> 'INFO'";

    // Act
    const ast = parser.parse(query);

    // Assert
    const cond = firstCondition(ast);
    expect(cond.operator).toBe('!=');
    expect(cond.field).toBe('severity_text');
    expect(cond.value).toBe('INFO');
  });

  it('parses IN (...) into an IN operator with a string array', () => {
    // Arrange
    const parser = new KafkaqlParser();
    const query = "SELECT * FROM logs WHERE LEVEL IN ('ERROR', 'WARN')";

    // Act
    const ast = parser.parse(query);

    // Assert
    const cond = firstCondition(ast);
    expect(cond.operator).toBe('IN');
    expect(cond.value).toEqual(['ERROR', 'WARN']);
  });

  it('parses LIMIT N into a LimitNode', () => {
    // Arrange
    const parser = new KafkaqlParser();
    const query = "SELECT * FROM logs WHERE SERVICE = 'api' LIMIT 10";

    // Act
    const ast = parser.parse(query);

    // Assert
    expect(ast.limit).toEqual({ type: 'LIMIT', value: 10 });
  });

  it('uses OR as the top-level operator when any OR is present', () => {
    // Arrange
    const parser = new KafkaqlParser();
    const query =
      "SELECT * FROM logs WHERE LEVEL = 'ERROR' AND SERVICE = 'api' OR LEVEL = 'FATAL'";

    // Act
    const ast = parser.parse(query);

    // Assert
    expect(ast.filter?.logicalOperator).toBe('OR');
    expect(ast.filter?.conditions).toHaveLength(3);
  });

  it('tolerates a trailing EMIT CHANGES; suffix', () => {
    // Arrange
    const parser = new KafkaqlParser();
    const query = "SELECT MESSAGE FROM logs WHERE SERVICE = 'api' EMIT CHANGES;";

    // Act
    const ast = parser.parse(query);

    // Assert
    expect(ast.target).toBe('logs');
    expect(ast.fields).toEqual(['body']);
    expect(firstCondition(ast).field).toBe('service_name');
  });

  it('maps unknown columns to labels.<lowercased> and throws on malformed input', () => {
    // Arrange
    const parser = new KafkaqlParser();
    const labelled = parser.parse("SELECT * FROM logs WHERE REGION = 'us-east'");

    // Act & Assert
    expect(firstCondition(labelled).field).toBe('labels.region');
    expect(() => parser.parse('DELETE FROM logs')).toThrow(TfqlParseError);
  });
});
