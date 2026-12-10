import {
  QueryDialect,
  TokenType,
  TfqlParseError,
  TfqlLexerError,
  TfqlTranslationError,
  parseDuration,
  TFQL_KEYWORDS,
  TARGET_TOKEN_MAP,
} from '../tfql.types';

describe('QueryDialect enum', () => {
  it('should have correct string values', () => {
    expect(QueryDialect.TFQL).toBe('tfql');
    expect(QueryDialect.PROMQL).toBe('promql');
    expect(QueryDialect.ELASTICSEARCH).toBe('elasticsearch');
    expect(QueryDialect.SQL).toBe('sql');
  });
});

describe('TfqlParseError', () => {
  it('should include position in the message', () => {
    const err = new TfqlParseError('unexpected token', 2, 5, 15);
    expect(err.message).toContain('line 2');
    expect(err.message).toContain('column 5');
    expect(err.message).toContain('unexpected token');
  });

  it('should have name TfqlParseError', () => {
    const err = new TfqlParseError('test', 1, 1, 0);
    expect(err.name).toBe('TfqlParseError');
  });

  it('should expose line, column, position, and optional token', () => {
    const token = { type: TokenType.FETCH, value: 'FETCH', line: 2, column: 5, position: 15 };
    const err = new TfqlParseError('unexpected token', 2, 5, 15, token);
    expect(err.line).toBe(2);
    expect(err.column).toBe(5);
    expect(err.position).toBe(15);
    expect(err.token).toBe(token);
  });

  it('should be an instance of Error', () => {
    const err = new TfqlParseError('test', 1, 1, 0);
    expect(err).toBeInstanceOf(Error);
  });
});

describe('TfqlLexerError', () => {
  it('should include position in the message', () => {
    const err = new TfqlLexerError('unexpected character @', 3, 10, 25);
    expect(err.message).toContain('line 3');
    expect(err.message).toContain('column 10');
    expect(err.message).toContain('unexpected character');
  });

  it('should have name TfqlLexerError', () => {
    const err = new TfqlLexerError('test', 1, 1, 0);
    expect(err.name).toBe('TfqlLexerError');
  });

  it('should expose line, column, and position', () => {
    const err = new TfqlLexerError('test', 3, 10, 25);
    expect(err.line).toBe(3);
    expect(err.column).toBe(10);
    expect(err.position).toBe(25);
  });
});

describe('TfqlTranslationError', () => {
  it('should include the message with translation error prefix', () => {
    const err = new TfqlTranslationError('unsupported aggregation topk');
    expect(err.message).toContain('Translation error');
    expect(err.message).toContain('unsupported aggregation topk');
  });

  it('should have name TfqlTranslationError', () => {
    const err = new TfqlTranslationError('test');
    expect(err.name).toBe('TfqlTranslationError');
  });

  it('should accept an optional AST node reference', () => {
    const node = { type: 'FETCH', target: 'metrics' } as any;
    const err = new TfqlTranslationError('cannot translate', node);
    expect(err.astNode).toBe(node);
  });
});

describe('parseDuration', () => {
  it('should parse seconds correctly', () => {
    const result = parseDuration('30s');
    expect(result.value).toBe(30);
    expect(result.unit).toBe('s');
    expect(result.totalSeconds).toBe(30);
  });

  it('should parse minutes correctly', () => {
    const result = parseDuration('5m');
    expect(result.value).toBe(5);
    expect(result.unit).toBe('m');
    expect(result.totalSeconds).toBe(300);
  });

  it('should parse hours correctly', () => {
    const result = parseDuration('2h');
    expect(result.value).toBe(2);
    expect(result.unit).toBe('h');
    expect(result.totalSeconds).toBe(7200);
  });

  it('should parse days correctly', () => {
    const result = parseDuration('7d');
    expect(result.value).toBe(7);
    expect(result.unit).toBe('d');
    expect(result.totalSeconds).toBe(7 * 86400);
  });

  it('should parse weeks correctly', () => {
    const result = parseDuration('1w');
    expect(result.totalSeconds).toBe(604800);
  });

  it('should parse months (M) as 30 days', () => {
    const result = parseDuration('1M');
    expect(result.totalSeconds).toBe(2592000);
  });

  it('should parse years (y) as 365 days', () => {
    const result = parseDuration('1y');
    expect(result.totalSeconds).toBe(31536000);
  });

  it('should throw for invalid format', () => {
    expect(() => parseDuration('1x')).toThrow('Invalid duration format: 1x');
    expect(() => parseDuration('')).toThrow();
    expect(() => parseDuration('5')).toThrow();
    expect(() => parseDuration('m5')).toThrow();
  });
});

describe('TFQL_KEYWORDS', () => {
  it('should map FETCH to TokenType.FETCH', () => {
    expect(TFQL_KEYWORDS['FETCH']).toBe(TokenType.FETCH);
  });

  it('should map both lowercase and uppercase METRICS', () => {
    expect(TFQL_KEYWORDS['metrics']).toBe(TokenType.METRICS);
    expect(TFQL_KEYWORDS['METRICS']).toBe(TokenType.METRICS);
  });

  it('should map aggregation functions', () => {
    expect(TFQL_KEYWORDS['count']).toBe(TokenType.COUNT);
    expect(TFQL_KEYWORDS['avg']).toBe(TokenType.AVG);
    expect(TFQL_KEYWORDS['p99']).toBe(TokenType.P99);
  });

  it('should map boolean literals', () => {
    expect(TFQL_KEYWORDS['true']).toBe(TokenType.BOOLEAN);
    expect(TFQL_KEYWORDS['false']).toBe(TokenType.BOOLEAN);
    expect(TFQL_KEYWORDS['null']).toBe(TokenType.NULL);
  });
});

describe('TARGET_TOKEN_MAP', () => {
  it('should map METRICS token to metrics target', () => {
    expect(TARGET_TOKEN_MAP[TokenType.METRICS]).toBe('metrics');
  });

  it('should map LOGS token to logs target', () => {
    expect(TARGET_TOKEN_MAP[TokenType.LOGS]).toBe('logs');
  });

  it('should map PODS token to pods target', () => {
    expect(TARGET_TOKEN_MAP[TokenType.PODS]).toBe('pods');
  });

  it('should map QUERIES token to queries target', () => {
    expect(TARGET_TOKEN_MAP[TokenType.QUERIES]).toBe('queries');
  });
});
