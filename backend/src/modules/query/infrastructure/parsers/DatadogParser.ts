import { Injectable } from '@nestjs/common';
import {
  FetchNode,
  FilterNode,
  ConditionNode,
  ComparisonOperator,
} from '../../domain/types/ast-nodes.types';
import { TfqlParseError } from '../../domain/types/tfql.types';

/**
 * Datadog Log Search Parser
 *
 * Converts Datadog log search query syntax into the TelemetryFlow TFQL AST.
 * Scope: log-search subset only. Always emits a FetchNode with target 'logs'.
 *
 * Supported syntax:
 *   - `key:value`                 → CONDITION '='  (facet `@`/tag prefixes stripped)
 *   - `-key:value` / `NOT key:v`  → CONDITION '!='
 *   - bare term / "quoted term"   → CONDITION field 'body' LIKE
 *   - wildcards `key:val*`        → CONDITION 'LIKE' (stars stripped)
 *   - `key:(a OR b)`              → CONDITION 'IN' value:string[]
 *   - `key:[1 TO 10]`             → two CONDITIONs (>=1 AND <=10)
 *   - `key:>5` / `>=` / `<` / `<=`→ mapped comparator CONDITION
 *   - AND / OR / NOT boolean glue → flat conditions[] w/ single top-level operator
 */
@Injectable()
export class DatadogParser {
  private input: string = '';
  private position: number = 0;

  parse(query: string): FetchNode {
    this.input = (query ?? '').trim();
    this.position = 0;

    if (this.input.length === 0) {
      throw new TfqlParseError('Empty Datadog query', 1, 1, 0);
    }

    const conditions: (ConditionNode | FilterNode)[] = [];
    let logicalOperator: 'AND' | 'OR' = 'AND';
    // A pending NOT applies to the next clause.
    let pendingNegate = false;

    while (this.position < this.input.length) {
      this.skipWhitespace();
      if (this.position >= this.input.length) break;

      // Boolean glue between clauses.
      const glue = this.tryReadBoolean();
      if (glue === 'AND') {
        continue;
      }
      if (glue === 'OR') {
        logicalOperator = 'OR';
        continue;
      }
      if (glue === 'NOT') {
        pendingNegate = true;
        continue;
      }

      const clause = this.parseClause(pendingNegate);
      pendingNegate = false;
      for (const c of clause) {
        conditions.push(c);
      }
    }

    if (conditions.length === 0) {
      throw new TfqlParseError('No parseable clauses in Datadog query', 1, 1, 0);
    }

    const fetchNode: FetchNode = { type: 'FETCH', target: 'logs' };
    fetchNode.filter = { type: 'FILTER', conditions, logicalOperator };
    return fetchNode;
  }

  /**
   * Parse a single clause. Returns one or more conditions (ranges expand to two).
   */
  private parseClause(negate: boolean): ConditionNode[] {
    // Leading `-` negation prefix on a term.
    let localNegate = negate;
    if (this.peek() === '-') {
      this.advance();
      localNegate = !localNegate;
    }

    const token = this.readToken();
    if (token.length === 0) {
      throw new TfqlParseError('Expected a search term', 1, this.position + 1, this.position);
    }

    const colonIdx = this.indexOfUnquotedColon(token);
    if (colonIdx < 0) {
      // Bare term / quoted phrase → body LIKE.
      const value = this.unquote(token).replace(/\*/g, '');
      return [
        {
          type: 'CONDITION',
          field: 'body',
          operator: 'LIKE',
          value,
        },
      ];
    }

    const rawKey = token.slice(0, colonIdx);
    const rawValue = token.slice(colonIdx + 1);
    const field = this.mapField(rawKey);

    return this.buildValueConditions(field, rawValue, localNegate);
  }

  private buildValueConditions(
    field: string,
    rawValue: string,
    negate: boolean,
  ): ConditionNode[] {
    // Range: [a TO b]
    if (rawValue.startsWith('[') && rawValue.endsWith(']')) {
      const inner = rawValue.slice(1, -1).trim();
      const parts = inner.split(/\s+TO\s+/i);
      if (parts.length !== 2) {
        throw new TfqlParseError(
          `Malformed range value: ${rawValue}`,
          1,
          this.position + 1,
          this.position,
        );
      }
      const low = parts[0].trim();
      const high = parts[1].trim();
      const conditions: ConditionNode[] = [];
      if (low !== '*') {
        conditions.push({ type: 'CONDITION', field, operator: '>=', value: this.coerce(low) });
      }
      if (high !== '*') {
        conditions.push({ type: 'CONDITION', field, operator: '<=', value: this.coerce(high) });
      }
      if (conditions.length === 0) {
        throw new TfqlParseError(
          `Range has no bounds: ${rawValue}`,
          1,
          this.position + 1,
          this.position,
        );
      }
      return conditions;
    }

    // Grouped OR/AND list: (a OR b)
    if (rawValue.startsWith('(') && rawValue.endsWith(')')) {
      const inner = rawValue.slice(1, -1).trim();
      const values = inner
        .split(/\s+(?:OR|AND)\s+/i)
        .map((v) => this.unquote(v.trim()).replace(/\*/g, ''))
        .filter((v) => v.length > 0);
      if (values.length === 0) {
        throw new TfqlParseError(
          `Empty group value: ${rawValue}`,
          1,
          this.position + 1,
          this.position,
        );
      }
      return [
        {
          type: 'CONDITION',
          field,
          operator: negate ? 'NOT IN' : 'IN',
          value: values,
        },
      ];
    }

    // Comparator prefixes: >, <, >=, <=
    const cmp = this.readComparator(rawValue);
    if (cmp) {
      return [{ type: 'CONDITION', field, operator: cmp.operator, value: this.coerce(cmp.rest) }];
    }

    // Wildcards → LIKE
    if (rawValue.includes('*')) {
      const value = this.unquote(rawValue).replace(/\*/g, '');
      return [
        {
          type: 'CONDITION',
          field,
          operator: negate ? 'NOT LIKE' : 'LIKE',
          value,
        },
      ];
    }

    // Plain equality.
    const value = this.coerce(this.unquote(rawValue));
    return [
      {
        type: 'CONDITION',
        field,
        operator: negate ? '!=' : '=',
        value,
      },
    ];
  }

  private readComparator(
    value: string,
  ): { operator: ComparisonOperator; rest: string } | null {
    if (value.startsWith('>=')) return { operator: '>=', rest: value.slice(2) };
    if (value.startsWith('<=')) return { operator: '<=', rest: value.slice(2) };
    if (value.startsWith('>')) return { operator: '>', rest: value.slice(1) };
    if (value.startsWith('<')) return { operator: '<', rest: value.slice(1) };
    return null;
  }

  /**
   * Map a Datadog facet/tag key to a canonical TFQL field name.
   */
  private mapField(rawKey: string): string {
    // Strip leading `@` (attribute facet).
    let key = rawKey.startsWith('@') ? rawKey.slice(1) : rawKey;
    // Normalise dd.* prefix (e.g. dd.trace_id).
    const ddNormalized = key.replace(/^dd\./, '');

    switch (ddNormalized) {
      case 'service':
        return 'service_name';
      case 'status':
      case 'level':
      case 'severity':
        return 'severity_text';
      case 'trace_id':
        return 'trace_id';
      case 'span_id':
        return 'span_id';
      case 'host':
        return 'labels.host';
      case 'source':
        return 'labels.source';
      case 'message':
      case 'body':
        return 'body';
      default:
        return `labels.${key}`;
    }
  }

  // ============================================================================
  // Tokenizer helpers
  // ============================================================================

  /**
   * Read a whitespace-delimited token, respecting quotes and bracket/paren groups.
   */
  private readToken(): string {
    const start = this.position;
    let depth = 0;
    let quote: string | null = null;

    while (this.position < this.input.length) {
      const ch = this.input[this.position];

      if (quote) {
        if (ch === '\\') {
          this.position += 2;
          continue;
        }
        if (ch === quote) {
          quote = null;
        }
        this.position++;
        continue;
      }

      if (ch === '"' || ch === "'") {
        quote = ch;
        this.position++;
        continue;
      }
      if (ch === '(' || ch === '[') {
        depth++;
        this.position++;
        continue;
      }
      if (ch === ')' || ch === ']') {
        if (depth > 0) depth--;
        this.position++;
        continue;
      }
      if (depth === 0 && /\s/.test(ch)) {
        break;
      }
      this.position++;
    }

    if (quote) {
      throw new TfqlParseError('Unterminated quoted string', 1, this.position + 1, this.position);
    }
    if (depth > 0) {
      throw new TfqlParseError('Unbalanced group', 1, this.position + 1, this.position);
    }

    return this.input.slice(start, this.position);
  }

  /**
   * Try to read a boolean operator at the current position. Restores on miss.
   */
  private tryReadBoolean(): 'AND' | 'OR' | 'NOT' | null {
    const start = this.position;
    const rest = this.input.slice(this.position);
    for (const op of ['AND', 'OR', 'NOT'] as const) {
      if (rest.startsWith(op)) {
        const next = rest[op.length];
        if (!next || /\s/.test(next)) {
          this.position += op.length;
          return op;
        }
      }
    }
    this.position = start;
    return null;
  }

  private indexOfUnquotedColon(token: string): number {
    let quote: string | null = null;
    for (let i = 0; i < token.length; i++) {
      const ch = token[i];
      if (quote) {
        if (ch === quote) quote = null;
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        continue;
      }
      // A group opening before any colon means this is not a key:value token.
      if (ch === '(' || ch === '[') {
        return -1;
      }
      if (ch === ':') {
        return i;
      }
    }
    return -1;
  }

  private unquote(value: string): string {
    const v = value.trim();
    if (v.length >= 2 && (v[0] === '"' || v[0] === "'") && v[v.length - 1] === v[0]) {
      return v.slice(1, -1);
    }
    return v;
  }

  /**
   * Coerce a scalar string to number when it is numeric, else return the string.
   */
  private coerce(value: string): unknown {
    const v = this.unquote(value);
    if (v.length > 0 && /^-?\d+(\.\d+)?$/.test(v)) {
      return Number(v);
    }
    return v;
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
}
