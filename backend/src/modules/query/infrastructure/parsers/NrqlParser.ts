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
 * NRQL Parser
 *
 * Parses the New Relic Query Language (NRQL) log-query subset and converts it
 * into the TelemetryFlow TFQL AST (a FetchNode targeting 'logs').
 *
 * Supported shape:
 *   SELECT <fields|*|count(*)> FROM Log WHERE <conditions> [SINCE ...] [LIMIT N]
 *
 * SINCE / UNTIL / TIMESERIES / FACET clauses are skipped gracefully.
 */
@Injectable()
export class NrqlParser {
  private input: string = '';
  private position: number = 0;

  /**
   * Parse an NRQL query into a TFQL FetchNode (target: 'logs').
   */
  parse(query: string): FetchNode {
    if (!query || query.trim().length === 0) {
      throw new TfqlParseError('Empty NRQL query', 1, 1, 0);
    }

    this.input = query.trim();
    this.position = 0;

    // SELECT
    if (!this.matchKeyword('SELECT')) {
      throw new TfqlParseError('Expected SELECT keyword', 1, this.position + 1, this.position);
    }

    const fields = this.parseSelectList();

    // FROM <EventType> — required (this is how we know it's NRQL)
    if (!this.matchKeyword('FROM')) {
      throw new TfqlParseError('Expected FROM keyword', 1, this.position + 1, this.position);
    }
    // Consume (and ignore) the event type identifier.
    const eventType = this.parseIdentifier();
    if (eventType.length === 0) {
      throw new TfqlParseError('Expected event type after FROM', 1, this.position + 1, this.position);
    }

    const fetchNode: FetchNode = {
      type: 'FETCH',
      target: 'logs',
    };

    if (fields.length > 0) {
      fetchNode.fields = fields;
    }

    // Optional WHERE
    this.skipWhitespace();
    if (this.matchKeyword('WHERE')) {
      const filter = this.parseWhere();
      if (filter.conditions.length > 0) {
        fetchNode.filter = filter;
      }
    }

    // Trailing clauses: LIMIT / SINCE / UNTIL / TIMESERIES / FACET (order-tolerant)
    const limit = this.parseTrailingClauses();
    if (limit) {
      fetchNode.limit = limit;
    }

    return fetchNode;
  }

  // ==========================================================================
  // SELECT list
  // ==========================================================================

  private parseSelectList(): string[] {
    const fields: string[] = [];

    while (this.position < this.input.length) {
      this.skipWhitespace();

      // Stop when FROM is reached.
      if (this.peekKeyword('FROM')) {
        break;
      }

      const token = this.parseSelectItem();

      // `*`, aggregates and functions (e.g. count(*)) do not map to a field.
      if (token !== null) {
        fields.push(token);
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
   * Parse a single SELECT item. Returns a mapped attribute field name, or null
   * for `*`, aggregates and function calls (which omit fields).
   */
  private parseSelectItem(): string | null {
    this.skipWhitespace();

    if (this.peek() === '*') {
      this.advance();
      return null;
    }

    const start = this.position;
    // An identifier possibly with dots (e.g. service.name).
    while (this.position < this.input.length) {
      const char = this.peek();
      if (/[a-zA-Z0-9_.]/.test(char)) {
        this.advance();
      } else {
        break;
      }
    }

    const name = this.input.slice(start, this.position);
    this.skipWhitespace();

    // Function call like count(*) / average(duration) — skip the parenthesized part, omit field.
    if (this.peek() === '(') {
      this.skipParenthesized();
      return null;
    }

    if (name.length === 0) {
      throw new TfqlParseError('Expected SELECT item', 1, this.position + 1, this.position);
    }

    // Aggregate-style bare keywords with no field mapping.
    if (name.toLowerCase() === 'count') {
      return null;
    }

    return this.mapField(name);
  }

  // ==========================================================================
  // WHERE clause
  // ==========================================================================

  private parseWhere(): FilterNode {
    const conditions: ConditionNode[] = [];
    let logicalOperator: 'AND' | 'OR' = 'AND';

    while (this.position < this.input.length) {
      this.skipWhitespace();

      // Stop at any trailing clause keyword.
      if (this.atTrailingClause()) {
        break;
      }

      const condition = this.parseCondition();
      conditions.push(condition);

      this.skipWhitespace();
      if (this.matchKeyword('AND')) {
        continue;
      }
      if (this.matchKeyword('OR')) {
        logicalOperator = 'OR';
        continue;
      }
      break;
    }

    return {
      type: 'FILTER',
      conditions,
      logicalOperator,
    };
  }

  private parseCondition(): ConditionNode {
    this.skipWhitespace();

    const rawField = this.parseIdentifier();
    if (rawField.length === 0) {
      throw new TfqlParseError('Expected field name in WHERE clause', 1, this.position + 1, this.position);
    }

    this.skipWhitespace();

    const { operator, negated } = this.parseOperator();

    this.skipWhitespace();

    let value: unknown;
    if (operator === 'IN' || operator === 'NOT IN') {
      value = this.parseValueList();
    } else if (operator === 'LIKE' || operator === 'NOT LIKE') {
      value = this.stripWildcards(this.parseScalarValue());
    } else {
      value = this.parseScalarValue();
    }

    const condition: ConditionNode = {
      type: 'CONDITION',
      field: this.mapField(rawField),
      operator,
      value,
    };

    if (negated) {
      condition.negated = true;
    }

    return condition;
  }

  private parseOperator(): { operator: ComparisonOperator; negated: boolean } {
    // Multi-word / word operators first.
    if (this.matchKeyword('NOT')) {
      this.skipWhitespace();
      if (this.matchKeyword('LIKE')) {
        return { operator: 'NOT LIKE', negated: true };
      }
      if (this.matchKeyword('IN')) {
        return { operator: 'NOT IN', negated: true };
      }
      if (this.matchKeyword('RLIKE')) {
        return { operator: 'NOT REGEX', negated: true };
      }
      throw new TfqlParseError('Expected LIKE/IN/RLIKE after NOT', 1, this.position + 1, this.position);
    }

    if (this.matchKeyword('LIKE')) {
      return { operator: 'LIKE', negated: false };
    }
    if (this.matchKeyword('IN')) {
      return { operator: 'IN', negated: false };
    }
    if (this.matchKeyword('RLIKE')) {
      return { operator: 'REGEX', negated: false };
    }

    // Symbolic operators (order matters: longest first).
    if (this.matchSymbol('!=')) {
      return { operator: '!=', negated: false };
    }
    if (this.matchSymbol('>=')) {
      return { operator: '>=', negated: false };
    }
    if (this.matchSymbol('<=')) {
      return { operator: '<=', negated: false };
    }
    if (this.matchSymbol('=~')) {
      return { operator: 'REGEX', negated: false };
    }
    if (this.matchSymbol('=')) {
      return { operator: '=', negated: false };
    }
    if (this.matchSymbol('>')) {
      return { operator: '>', negated: false };
    }
    if (this.matchSymbol('<')) {
      return { operator: '<', negated: false };
    }

    throw new TfqlParseError('Expected comparison operator', 1, this.position + 1, this.position);
  }

  private parseValueList(): string[] {
    this.skipWhitespace();
    if (this.peek() !== '(') {
      throw new TfqlParseError("Expected '(' after IN", 1, this.position + 1, this.position);
    }
    this.advance(); // (

    const values: string[] = [];
    while (this.position < this.input.length && this.peek() !== ')') {
      this.skipWhitespace();
      values.push(this.parseScalarValue());
      this.skipWhitespace();
      if (this.peek() === ',') {
        this.advance();
      }
    }

    if (this.peek() !== ')') {
      throw new TfqlParseError("Expected ')' to close IN list", 1, this.position + 1, this.position);
    }
    this.advance(); // )

    return values;
  }

  /**
   * Parse a scalar value: quoted string, number or bare token. Surrounding
   * quotes are stripped from string values.
   */
  private parseScalarValue(): string {
    this.skipWhitespace();
    const quote = this.peek();

    if (quote === '"' || quote === "'") {
      this.advance();
      const start = this.position;
      while (this.position < this.input.length && this.peek() !== quote) {
        if (this.peek() === '\\') {
          this.advance();
        }
        this.advance();
      }
      const value = this.input.slice(start, this.position);
      if (this.peek() !== quote) {
        throw new TfqlParseError('Unterminated string literal', 1, this.position + 1, this.position);
      }
      this.advance(); // closing quote
      return value;
    }

    // Bare token (number / boolean / unquoted identifier).
    const start = this.position;
    while (this.position < this.input.length) {
      const char = this.peek();
      if (/[a-zA-Z0-9_.\-+]/.test(char)) {
        this.advance();
      } else {
        break;
      }
    }
    const raw = this.input.slice(start, this.position);
    if (raw.length === 0) {
      throw new TfqlParseError('Expected value', 1, this.position + 1, this.position);
    }
    return raw;
  }

  // ==========================================================================
  // Trailing clauses (LIMIT / SINCE / UNTIL / TIMESERIES / FACET)
  // ==========================================================================

  private parseTrailingClauses(): LimitNode | null {
    let limit: LimitNode | null = null;

    while (this.position < this.input.length) {
      this.skipWhitespace();
      if (this.position >= this.input.length) {
        break;
      }

      if (this.matchKeyword('LIMIT')) {
        this.skipWhitespace();
        const numStr = this.parseScalarValue();
        const value = parseInt(numStr, 10);
        if (Number.isNaN(value)) {
          throw new TfqlParseError('Expected numeric LIMIT value', 1, this.position + 1, this.position);
        }
        limit = { type: 'LIMIT', value };
        continue;
      }

      // Skip SINCE / UNTIL / TIMESERIES / FACET and their tokens gracefully.
      if (
        this.matchKeyword('SINCE') ||
        this.matchKeyword('UNTIL') ||
        this.matchKeyword('TIMESERIES') ||
        this.matchKeyword('FACET') ||
        this.matchKeyword('COMPARE') ||
        this.matchKeyword('WITH')
      ) {
        this.skipUntilClauseKeyword();
        continue;
      }

      // Unknown trailing token — advance to avoid an infinite loop.
      this.advance();
    }

    return limit;
  }

  private skipUntilClauseKeyword(): void {
    while (this.position < this.input.length) {
      this.skipWhitespace();
      if (this.position >= this.input.length || this.atTrailingClause()) {
        return;
      }
      // Consume one token.
      const before = this.position;
      while (this.position < this.input.length && !/\s/.test(this.peek())) {
        this.advance();
      }
      if (this.position === before) {
        this.advance();
      }
    }
  }

  // ==========================================================================
  // Field mapping
  // ==========================================================================

  private mapField(name: string): string {
    const key = name.toLowerCase();
    const mapping: Record<string, string> = {
      message: 'body',
      body: 'body',
      service: 'service_name',
      servicename: 'service_name',
      'service.name': 'service_name',
      level: 'severity_text',
      severity: 'severity_text',
      loglevel: 'severity_text',
      'trace.id': 'trace_id',
      traceid: 'trace_id',
      trace_id: 'trace_id',
      'span.id': 'span_id',
      spanid: 'span_id',
      span_id: 'span_id',
    };

    const mapped = mapping[key];
    if (mapped) {
      return mapped;
    }

    return `labels.${name}`;
  }

  private stripWildcards(value: string): string {
    return value.replace(/^%+/, '').replace(/%+$/, '');
  }

  // ==========================================================================
  // Tokenizer helpers
  // ==========================================================================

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

  private skipParenthesized(): void {
    if (this.peek() !== '(') return;
    let depth = 0;
    do {
      const char = this.peek();
      if (char === '(') depth++;
      else if (char === ')') depth--;
      this.advance();
    } while (depth > 0 && this.position < this.input.length);
  }

  /**
   * Case-insensitive keyword match with a word boundary. Consumes on success.
   */
  private matchKeyword(keyword: string): boolean {
    this.skipWhitespace();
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

  private matchSymbol(symbol: string): boolean {
    if (this.input.startsWith(symbol, this.position)) {
      this.position += symbol.length;
      return true;
    }
    return false;
  }

  private atTrailingClause(): boolean {
    return (
      this.peekKeyword('LIMIT') ||
      this.peekKeyword('SINCE') ||
      this.peekKeyword('UNTIL') ||
      this.peekKeyword('TIMESERIES') ||
      this.peekKeyword('FACET') ||
      this.peekKeyword('COMPARE') ||
      this.peekKeyword('WITH')
    );
  }
}
