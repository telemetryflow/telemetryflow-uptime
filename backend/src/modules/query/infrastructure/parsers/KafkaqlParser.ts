import { Injectable } from '@nestjs/common';
import {
  FetchNode,
  FilterNode,
  ConditionNode,
  ComparisonOperator,
  LimitNode,
} from '../../domain/types/ast-nodes.types';
import { TfqlParseError } from '../../domain/types/tfql.types';

/**
 * Kafka KSQL (ksqlDB SQL) Parser
 *
 * Parses the log-query subset of ksqlDB SQL and converts it to a TFQL FETCH
 * AST always targeting `logs`. Hand-written scanner mirroring PromqlParser.
 *
 * Supported shape:
 *   SELECT <cols|*> FROM <stream> WHERE <conditions> [LIMIT N] [EMIT CHANGES];
 */
@Injectable()
export class KafkaqlParser {
  private input: string = '';
  private position: number = 0;

  /**
   * Parse a KSQL log query into a TFQL FetchNode.
   */
  parse(query: string): FetchNode {
    if (typeof query !== 'string' || query.trim().length === 0) {
      throw new TfqlParseError('Empty KSQL query', 1, 1, 0);
    }

    // Normalize: strip trailing semicolon and trailing `EMIT CHANGES`.
    this.input = this.normalize(query);
    this.position = 0;

    // SELECT is the required KSQL signal.
    this.skipWhitespace();
    if (!this.matchKeyword('SELECT')) {
      throw new TfqlParseError('Expected SELECT', 1, this.position + 1, this.position);
    }

    const fields = this.parseSelectList();

    this.skipWhitespace();
    if (!this.matchKeyword('FROM')) {
      throw new TfqlParseError('Expected FROM', 1, this.position + 1, this.position);
    }

    // Stream/table name — required by KSQL but not used for logs target.
    const stream = this.parseIdentifier();
    if (stream.length === 0) {
      throw new TfqlParseError('Expected stream name after FROM', 1, this.position + 1, this.position);
    }

    const fetchNode: FetchNode = {
      type: 'FETCH',
      target: 'logs',
    };

    if (fields.length > 0) {
      fetchNode.fields = fields;
    }

    // Optional WHERE clause.
    this.skipWhitespace();
    if (this.matchKeyword('WHERE')) {
      const filter = this.parseWhere();
      if (filter.conditions.length > 0) {
        fetchNode.filter = filter;
      }
    }

    // Optional LIMIT clause.
    this.skipWhitespace();
    if (this.matchKeyword('LIMIT')) {
      fetchNode.limit = this.parseLimit();
    }

    return fetchNode;
  }

  // ============================================================================
  // SELECT list
  // ============================================================================

  private parseSelectList(): string[] {
    const fields: string[] = [];

    // eslint-disable-next-line no-constant-condition
    while (true) {
      this.skipWhitespace();

      if (this.peek() === '*') {
        this.advance();
        this.skipWhitespace();
        // `*` means all columns — omit fields.
        if (this.peek() === ',') {
          this.advance();
          continue;
        }
        return [];
      }

      const col = this.parseSelectColumn();
      if (col.length > 0) {
        const mapped = this.mapField(col);
        if (!fields.includes(mapped)) {
          fields.push(mapped);
        }
      }

      this.skipWhitespace();
      if (this.peek() === ',') {
        this.advance();
        continue;
      }
      break;
    }

    return fields;
  }

  /**
   * Read a single SELECT column token. Tolerates function calls like
   * `LCASE(message)` by consuming balanced parentheses and extracting the
   * inner-most identifier-ish token for mapping.
   */
  private parseSelectColumn(): string {
    this.skipWhitespace();
    const start = this.position;
    let depth = 0;

    while (this.position < this.input.length) {
      const char = this.peek();
      if (char === '(') {
        depth++;
        this.advance();
      } else if (char === ')') {
        if (depth === 0) break;
        depth--;
        this.advance();
      } else if (depth === 0 && (char === ',' || /\s/.test(char))) {
        break;
      } else {
        this.advance();
      }
    }

    const raw = this.input.slice(start, this.position).trim();
    return this.extractColumnName(raw);
  }

  /**
   * Extract the column name from a possibly-functional expression.
   * `LCASE(message)` -> `message`; `message AS msg` -> `message`.
   */
  private extractColumnName(raw: string): string {
    if (raw.length === 0) return '';

    // Strip alias: `col AS name` / `col name`.
    const aliasMatch = raw.match(/^(.*?)\s+as\s+[a-zA-Z_][\w]*$/i);
    let expr = aliasMatch ? aliasMatch[1].trim() : raw;

    // If a function call, take the inner-most argument.
    const fnMatch = expr.match(/\(([^()]*)\)/);
    if (fnMatch && fnMatch[1].trim().length > 0) {
      expr = fnMatch[1].trim();
    }

    // Take first bare identifier token.
    const idMatch = expr.match(/[a-zA-Z_][\w.]*/);
    return idMatch ? idMatch[0] : '';
  }

  // ============================================================================
  // WHERE clause
  // ============================================================================

  private parseWhere(): FilterNode {
    const conditions: ConditionNode[] = [];
    let logicalOperator: 'AND' | 'OR' = 'AND';
    let sawOr = false;

    // eslint-disable-next-line no-constant-condition
    while (true) {
      this.skipWhitespace();
      if (this.isClauseBoundary()) break;

      conditions.push(this.parseCondition());

      this.skipWhitespace();
      if (this.matchKeyword('AND')) {
        continue;
      }
      if (this.matchKeyword('OR')) {
        sawOr = true;
        continue;
      }
      break;
    }

    if (sawOr) {
      logicalOperator = 'OR';
    }

    return {
      type: 'FILTER',
      conditions,
      logicalOperator,
    };
  }

  private parseCondition(): ConditionNode {
    this.skipWhitespace();
    const column = this.parseIdentifier();
    if (column.length === 0) {
      throw new TfqlParseError('Expected column in WHERE condition', 1, this.position + 1, this.position);
    }

    const field = this.mapField(column);
    this.skipWhitespace();

    // NOT LIKE / NOT IN.
    if (this.matchKeyword('NOT')) {
      this.skipWhitespace();
      if (this.matchKeyword('LIKE')) {
        const raw = this.parseValue();
        return { type: 'CONDITION', field, operator: 'NOT LIKE', value: this.stripLike(raw) };
      }
      if (this.matchKeyword('IN')) {
        return { type: 'CONDITION', field, operator: 'NOT IN', value: this.parseInList() };
      }
      throw new TfqlParseError('Expected LIKE or IN after NOT', 1, this.position + 1, this.position);
    }

    if (this.matchKeyword('LIKE')) {
      const raw = this.parseValue();
      return { type: 'CONDITION', field, operator: 'LIKE', value: this.stripLike(raw) };
    }

    if (this.matchKeyword('IN')) {
      return { type: 'CONDITION', field, operator: 'IN', value: this.parseInList() };
    }

    // Comparison operators.
    const operator = this.parseComparisonOperator();
    const value = this.parseValue();

    return { type: 'CONDITION', field, operator, value: this.coerceValue(value) };
  }

  private parseComparisonOperator(): ComparisonOperator {
    this.skipWhitespace();
    const two = this.input.slice(this.position, this.position + 2);

    if (two === '<>' || two === '!=') {
      this.position += 2;
      return '!=';
    }
    if (two === '>=') {
      this.position += 2;
      return '>=';
    }
    if (two === '<=') {
      this.position += 2;
      return '<=';
    }

    const one = this.peek();
    if (one === '=') {
      this.advance();
      return '=';
    }
    if (one === '>') {
      this.advance();
      return '>';
    }
    if (one === '<') {
      this.advance();
      return '<';
    }

    throw new TfqlParseError(
      `Expected comparison operator, got '${one}'`,
      1,
      this.position + 1,
      this.position,
    );
  }

  private parseInList(): string[] {
    this.skipWhitespace();
    this.expect('(');
    const values: string[] = [];

    while (this.peek() !== ')' && this.position < this.input.length) {
      this.skipWhitespace();
      const raw = this.parseValue();
      values.push(this.stripQuotes(raw));
      this.skipWhitespace();
      if (this.peek() === ',') {
        this.advance();
        this.skipWhitespace();
      }
    }

    this.expect(')');
    return values;
  }

  private parseLimit(): LimitNode {
    this.skipWhitespace();
    const start = this.position;
    while (this.position < this.input.length && /[0-9]/.test(this.peek())) {
      this.advance();
    }
    const raw = this.input.slice(start, this.position);
    if (raw.length === 0) {
      throw new TfqlParseError('Expected number after LIMIT', 1, this.position + 1, this.position);
    }
    return { type: 'LIMIT', value: parseInt(raw, 10) };
  }

  // ============================================================================
  // Field mapping
  // ============================================================================

  private mapField(rawColumn: string): string {
    const col = rawColumn.trim().toLowerCase();

    switch (col) {
      case 'message':
      case 'body':
      case 'value':
        return 'body';
      case 'service':
      case 'service_name':
        return 'service_name';
      case 'level':
      case 'severity':
      case 'severity_text':
        return 'severity_text';
      case 'trace_id':
        return 'trace_id';
      case 'span_id':
        return 'span_id';
      default:
        return `labels.${col}`;
    }
  }

  // ============================================================================
  // Value helpers
  // ============================================================================

  private parseValue(): string {
    this.skipWhitespace();
    const quote = this.peek();

    if (quote === "'" || quote === '"') {
      this.advance();
      const start = this.position;
      while (this.position < this.input.length && this.peek() !== quote) {
        if (this.peek() === '\\') {
          this.advance();
        }
        this.advance();
      }
      const value = this.input.slice(start, this.position);
      this.expect(quote);
      return value;
    }

    // Bare token (number / identifier).
    const start = this.position;
    while (this.position < this.input.length) {
      const char = this.peek();
      if (/[\s,()]/.test(char)) break;
      this.advance();
    }
    const raw = this.input.slice(start, this.position);
    if (raw.length === 0) {
      throw new TfqlParseError('Expected value', 1, this.position + 1, this.position);
    }
    return raw;
  }

  private coerceValue(raw: string): unknown {
    // Numeric literal.
    if (/^-?\d+(\.\d+)?$/.test(raw)) {
      return parseFloat(raw);
    }
    const lower = raw.toLowerCase();
    if (lower === 'true') return true;
    if (lower === 'false') return false;
    return this.stripQuotes(raw);
  }

  private stripQuotes(raw: string): string {
    if (raw.length >= 2) {
      const first = raw[0];
      const last = raw[raw.length - 1];
      if ((first === "'" && last === "'") || (first === '"' && last === '"')) {
        return raw.slice(1, -1);
      }
    }
    return raw;
  }

  private stripLike(raw: string): string {
    return this.stripQuotes(raw).replace(/^%+/, '').replace(/%+$/, '');
  }

  // ============================================================================
  // Scanner primitives (mirror PromqlParser)
  // ============================================================================

  private normalize(query: string): string {
    let s = query.trim();
    // Strip trailing semicolon(s).
    s = s.replace(/;+\s*$/g, '').trim();
    // Strip trailing EMIT CHANGES (case-insensitive).
    s = s.replace(/\bemit\s+changes\b\s*$/i, '').trim();
    return s;
  }

  private isClauseBoundary(): boolean {
    const save = this.position;
    const boundary =
      this.peekKeyword('LIMIT') || this.peekKeyword('EMIT') || this.peek() === '\0';
    this.position = save;
    return boundary;
  }

  private parseIdentifier(): string {
    this.skipWhitespace();
    const start = this.position;
    while (this.position < this.input.length) {
      const char = this.peek();
      if (/[a-zA-Z0-9_.]/.test(char)) {
        this.advance();
      } else {
        break;
      }
    }
    return this.input.slice(start, this.position);
  }

  private peek(): string {
    if (this.position >= this.input.length) return '\0';
    return this.input[this.position];
  }

  private advance(): string {
    return this.input[this.position++];
  }

  private skipWhitespace(): void {
    while (this.position < this.input.length && /\s/.test(this.input[this.position])) {
      this.position++;
    }
  }

  /**
   * Match a keyword case-insensitively, consuming it and requiring a
   * non-identifier boundary afterwards.
   */
  private matchKeyword(keyword: string): boolean {
    if (this.peekKeyword(keyword)) {
      this.position += keyword.length;
      return true;
    }
    return false;
  }

  private peekKeyword(keyword: string): boolean {
    const remaining = this.input.slice(this.position);
    if (remaining.toLowerCase().startsWith(keyword.toLowerCase())) {
      const nextChar = remaining[keyword.length];
      if (!nextChar || !/[a-zA-Z0-9_]/.test(nextChar)) {
        return true;
      }
    }
    return false;
  }

  private expect(char: string): void {
    if (this.peek() !== char) {
      throw new TfqlParseError(
        `Expected '${char}', got '${this.peek()}'`,
        1,
        this.position + 1,
        this.position,
      );
    }
    this.advance();
  }
}
