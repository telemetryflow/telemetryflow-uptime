import { Injectable } from '@nestjs/common';
import {
  FetchNode,
  FilterNode,
  ConditionNode,
  LimitNode,
  ComparisonOperator,
  LogicalOperator,
} from '../../domain/types/ast-nodes.types';
import { TfqlParseError } from '../../domain/types/tfql.types';

/**
 * Splunk SPL Parser
 *
 * Converts the log-search subset of Splunk's Search Processing Language (SPL)
 * into the TelemetryFlow TFQL AST (a logs FetchNode).
 *
 * Supported subset:
 *   - bare search terms / quoted strings -> body LIKE
 *   - key=value / key!=value with field mapping
 *   - SPL `*` wildcards -> LIKE
 *   - boolean AND / OR / NOT
 *   - `| head N` / `| tail N` -> limit
 *   - leading `search` command keyword is ignored
 *   - unmapped transforming commands (stats/table/eval/...) are skipped, not fatal
 */

type SplTokenType = 'WORD' | 'STRING' | 'PIPE' | 'LPAREN' | 'RPAREN';

interface SplToken {
  type: SplTokenType;
  value: string;
  position: number;
}

@Injectable()
export class SplunkParser {
  private input = '';
  private position = 0;

  /**
   * Parse an SPL query into a TFQL logs FetchNode.
   */
  parse(query: string): FetchNode {
    if (typeof query !== 'string' || query.trim().length === 0) {
      throw new TfqlParseError('Empty SPL query', 1, 1, 0);
    }

    this.input = query.trim();
    this.position = 0;

    const tokens = this.tokenize();
    return this.convertToTfqlAst(tokens);
  }

  // ==========================================================================
  // Tokenizer (hand-written scanner)
  // ==========================================================================

  private tokenize(): SplToken[] {
    const tokens: SplToken[] = [];

    while (this.position < this.input.length) {
      this.skipWhitespace();
      if (this.position >= this.input.length) {
        break;
      }

      const char = this.input[this.position];
      const start = this.position;

      if (char === '|') {
        this.position++;
        tokens.push({ type: 'PIPE', value: '|', position: start });
        continue;
      }

      if (char === '(') {
        this.position++;
        tokens.push({ type: 'LPAREN', value: '(', position: start });
        continue;
      }

      if (char === ')') {
        this.position++;
        tokens.push({ type: 'RPAREN', value: ')', position: start });
        continue;
      }

      if (char === '"' || char === "'") {
        tokens.push({ type: 'STRING', value: this.readString(char), position: start });
        continue;
      }

      // A word: a run of non-whitespace, non-special chars. A quoted segment can
      // appear inside a key=value pair (key="some value") so we handle quotes
      // encountered mid-word too.
      tokens.push({ type: 'WORD', value: this.readWord(), position: start });
    }

    return tokens;
  }

  private readString(quote: string): string {
    this.position++; // opening quote
    const start = this.position;

    while (this.position < this.input.length && this.input[this.position] !== quote) {
      if (this.input[this.position] === '\\') {
        this.position++; // skip escape char
      }
      this.position++;
    }

    if (this.position >= this.input.length) {
      throw new TfqlParseError('Unterminated quoted string', 1, start + 1, start);
    }

    const value = this.input.slice(start, this.position);
    this.position++; // closing quote
    return value;
  }

  private readWord(): string {
    let result = '';

    while (this.position < this.input.length) {
      const char = this.input[this.position];
      if (/\s/.test(char) || char === '|' || char === '(' || char === ')') {
        break;
      }
      if (char === '"' || char === "'") {
        // embedded quoted segment (e.g. key="some value")
        result += this.readString(char);
        continue;
      }
      result += char;
      this.position++;
    }

    return result;
  }

  // ==========================================================================
  // Convert token stream to TFQL AST
  // ==========================================================================

  private convertToTfqlAst(tokens: SplToken[]): FetchNode {
    const conditions: ConditionNode[] = [];
    let logicalOperator: LogicalOperator = 'AND';
    let limit: LimitNode | undefined;
    let negateNext = false;

    let i = 0;

    // Skip a leading `search` command keyword.
    if (tokens.length > 0 && tokens[0].type === 'WORD' && tokens[0].value.toLowerCase() === 'search') {
      i = 1;
    }

    while (i < tokens.length) {
      const token = tokens[i];

      if (token.type === 'PIPE') {
        i = this.handlePipeCommand(tokens, i, (n) => (limit = n));
        continue;
      }

      // Parentheses: treat as transparent grouping in this flat subset.
      if (token.type === 'LPAREN' || token.type === 'RPAREN') {
        i++;
        continue;
      }

      const upper = token.type === 'WORD' ? token.value.toUpperCase() : '';

      if (token.type === 'WORD' && upper === 'AND') {
        logicalOperator = 'AND';
        i++;
        continue;
      }

      if (token.type === 'WORD' && upper === 'OR') {
        logicalOperator = 'OR';
        i++;
        continue;
      }

      if (token.type === 'WORD' && upper === 'NOT') {
        negateNext = true;
        i++;
        continue;
      }

      const condition = this.tokenToCondition(token, negateNext);
      negateNext = false;
      if (condition) {
        conditions.push(condition);
      }
      i++;
    }

    const fetchNode: FetchNode = {
      type: 'FETCH',
      target: 'logs',
    };

    if (conditions.length > 0) {
      const filter: FilterNode = {
        type: 'FILTER',
        conditions,
        logicalOperator,
      };
      fetchNode.filter = filter;
    }

    if (limit) {
      fetchNode.limit = limit;
    }

    return fetchNode;
  }

  /**
   * Handle a `| command ...` segment. Only `head`/`tail` (limit) are mapped;
   * every other transforming command is skipped up to the next pipe.
   * Returns the index positioned at the next pipe or end.
   */
  private handlePipeCommand(
    tokens: SplToken[],
    pipeIndex: number,
    setLimit: (limit: LimitNode) => void,
  ): number {
    let i = pipeIndex + 1;

    if (i >= tokens.length || tokens[i].type !== 'WORD') {
      throw new TfqlParseError('Expected command after pipe', 1, 1, tokens[pipeIndex].position);
    }

    const command = tokens[i].value.toLowerCase();
    i++;

    if (command === 'head' || command === 'tail') {
      if (i >= tokens.length || tokens[i].type !== 'WORD') {
        throw new TfqlParseError(`Expected numeric argument for '${command}'`, 1, 1, tokens[pipeIndex].position);
      }
      const raw = tokens[i].value;
      const value = Number.parseInt(raw, 10);
      if (Number.isNaN(value) || value <= 0) {
        throw new TfqlParseError(`Invalid numeric argument for '${command}': ${raw}`, 1, 1, tokens[i].position);
      }
      setLimit({ type: 'LIMIT', value });
      i++;
    }

    // Skip any remaining tokens of this command until the next pipe.
    while (i < tokens.length && tokens[i].type !== 'PIPE') {
      i++;
    }

    return i;
  }

  /**
   * Convert a single search token into a ConditionNode.
   */
  private tokenToCondition(token: SplToken, negated: boolean): ConditionNode | null {
    // Quoted strings and bare terms map to body LIKE.
    if (token.type === 'STRING') {
      return this.bodyCondition(token.value, negated);
    }

    const raw = token.value;
    if (raw.length === 0) {
      return null;
    }

    // key!=value
    const neqIndex = raw.indexOf('!=');
    if (neqIndex > 0) {
      const key = raw.slice(0, neqIndex);
      const value = raw.slice(neqIndex + 2);
      return this.keyValueCondition(key, value, true, negated);
    }

    // key=value
    const eqIndex = raw.indexOf('=');
    if (eqIndex > 0) {
      const key = raw.slice(0, eqIndex);
      const value = raw.slice(eqIndex + 1);
      return this.keyValueCondition(key, value, false, negated);
    }

    // Bare search term -> body LIKE.
    return this.bodyCondition(raw, negated);
  }

  private bodyCondition(term: string, negated: boolean): ConditionNode {
    const { value } = this.normalizeWildcard(term);
    return {
      type: 'CONDITION',
      field: 'body',
      operator: negated ? 'NOT LIKE' : 'LIKE',
      value,
    };
  }

  private keyValueCondition(
    key: string,
    rawValue: string,
    notEquals: boolean,
    negated: boolean,
  ): ConditionNode {
    const field = this.mapField(key);
    const { value, hasWildcard } = this.normalizeWildcard(rawValue);

    let operator: ComparisonOperator;
    if (hasWildcard) {
      operator = negated || notEquals ? 'NOT LIKE' : 'LIKE';
    } else if (notEquals) {
      operator = '!=';
    } else {
      operator = negated ? '!=' : '=';
    }

    return {
      type: 'CONDITION',
      field,
      operator,
      value,
    };
  }

  /**
   * Strip surrounding SPL `*` wildcards and report whether any were present.
   */
  private normalizeWildcard(value: string): { value: string; hasWildcard: boolean } {
    const hasWildcard = value.includes('*');
    if (!hasWildcard) {
      return { value, hasWildcard: false };
    }
    const stripped = value.replace(/^\*+/, '').replace(/\*+$/, '');
    return { value: stripped, hasWildcard: true };
  }

  /**
   * Map an SPL field name to the canonical TFQL log field.
   */
  private mapField(key: string): string {
    const lower = key.toLowerCase();

    switch (lower) {
      case 'source':
      case 'sourcetype':
      case 'host':
        return lower;
      case 'service':
      case 'servicename':
        return 'service_name';
      case 'level':
      case 'severity':
      case 'loglevel':
        return 'severity_text';
      case 'trace_id':
      case 'traceid':
        return 'trace_id';
      case 'span_id':
      case 'spanid':
        return 'span_id';
      default:
        return `labels.${key}`;
    }
  }

  private skipWhitespace(): void {
    while (this.position < this.input.length && /\s/.test(this.input[this.position])) {
      this.position++;
    }
  }
}
