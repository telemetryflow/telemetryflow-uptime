import { Injectable, Logger } from '@nestjs/common';
import { QueryDialect } from '../../domain/types/tfql.types';
import {
  TfqlAstNode,
  FetchNode,
  FilterNode,
  ConditionNode,
} from '../../domain/types/ast-nodes.types';
import { LogsQueryFilter } from '../../domain/types';
import {
  DialectDetector,
  TfqlParser,
  PromqlParser,
  ElasticParser,
  KafkaqlParser,
  NrqlParser,
  DatadogParser,
  SplunkParser,
} from '../../infrastructure/parsers';

/**
 * Query Parser Service
 *
 * Single entry point that turns a raw query string written in ANY supported
 * dialect (TFQL, PromQL, Elasticsearch, Kafka KSQL, NRQL, Datadog, Splunk SPL)
 * into the shared TFQL AST, and bridges that AST into the structured
 * `LogsQueryFilter` consumed by the logs query pipeline.
 *
 * This is what makes "logs query can use PromQL / Kafka QL / NRQL /
 * Elasticsearch / Datadog / Splunk within the same query surface as TFQL"
 * actually work end-to-end.
 */
@Injectable()
export class QueryParserService {
  private readonly logger = new Logger(QueryParserService.name);

  constructor(
    private readonly dialectDetector: DialectDetector,
    private readonly tfqlParser: TfqlParser,
    private readonly promqlParser: PromqlParser,
    private readonly elasticParser: ElasticParser,
    private readonly kafkaqlParser: KafkaqlParser,
    private readonly nrqlParser: NrqlParser,
    private readonly datadogParser: DatadogParser,
    private readonly splunkParser: SplunkParser,
  ) {}

  /**
   * Detect the dialect of a raw query string.
   */
  detect(query: string): QueryDialect {
    return this.dialectDetector.detect(query);
  }

  /**
   * Parse a raw query into the TFQL AST. When `dialect` is omitted it is
   * auto-detected; callers that know the dialect (e.g. a UI language dropdown)
   * SHOULD pass it explicitly since auto-detection is best-effort.
   */
  parse(query: string, dialect?: QueryDialect): TfqlAstNode {
    const resolved = dialect ?? this.detect(query);

    switch (resolved) {
      case QueryDialect.PROMQL:
        return this.promqlParser.parse(query);
      case QueryDialect.ELASTICSEARCH:
        return this.elasticParser.parse(query);
      case QueryDialect.KAFKA:
        return this.kafkaqlParser.parse(query);
      case QueryDialect.NRQL:
        return this.nrqlParser.parse(query);
      case QueryDialect.DATADOG:
        return this.datadogParser.parse(query);
      case QueryDialect.SPLUNK:
        return this.splunkParser.parse(query);
      case QueryDialect.SQL:
      case QueryDialect.TFQL:
      default:
        return this.tfqlParser.parse(query);
    }
  }

  /**
   * Parse a raw query (any dialect) directly into a `LogsQueryFilter`, ready to
   * hand to `QueryLogsQuery`. Non-log AST targets are still translated on a
   * best-effort basis (conditions are mapped by field name).
   */
  parseToLogsFilter(query: string, dialect?: QueryDialect): LogsQueryFilter {
    const ast = this.parse(query, dialect);
    return this.toLogsFilter(ast);
  }

  /**
   * Bridge a TFQL AST node into the structured logs filter. Only FETCH nodes
   * carry filters; anything else yields an empty filter.
   */
  toLogsFilter(ast: TfqlAstNode): LogsQueryFilter {
    const filter: LogsQueryFilter = {};
    if (ast.type !== 'FETCH') return filter;

    const fetch = ast as FetchNode;
    if (!fetch.filter) return filter;

    const conditions = this.flattenConditions(fetch.filter);
    const searchTerms: string[] = [];
    const serviceNames: string[] = [];
    const severityTexts: string[] = [];
    const logAttributes: Record<string, string> = {};

    for (const cond of conditions) {
      // Normalize the field: drop a `labels.` prefix (some parsers, e.g. PromQL,
      // route every matcher through `labels.*`) so canonical field names still
      // resolve — `labels.level` must map to severity, not a raw attribute.
      const rawField = cond.field.startsWith('labels.')
        ? cond.field.slice('labels.'.length)
        : cond.field;
      const field = rawField.toLowerCase();
      const value = cond.value;

      // Full-text search on the body / message.
      if (field === 'body' || field === 'message') {
        this.pushValues(value).forEach((v) => searchTerms.push(v));
        continue;
      }

      // PromQL metric-name synthetic condition — irrelevant to log filtering.
      if (field === 'metric_name') {
        continue;
      }

      if (field === 'service_name' || field === 'service') {
        this.pushValues(value).forEach((v) => serviceNames.push(v));
        continue;
      }

      if (field === 'severity_text' || field === 'severity' || field === 'level') {
        this.pushValues(value).forEach((v) => severityTexts.push(v));
        continue;
      }

      if (field === 'trace_id') {
        filter.traceId = String(this.pushValues(value)[0] ?? '');
        continue;
      }

      if (field === 'span_id') {
        filter.spanId = String(this.pushValues(value)[0] ?? '');
        continue;
      }

      // Numeric severity bounds from comparison operators.
      if (field === 'severity_number') {
        const num = Number(value);
        if (!Number.isNaN(num)) {
          if (cond.operator === '>=' || cond.operator === '>') filter.minSeverity = num;
          else if (cond.operator === '<=' || cond.operator === '<') filter.maxSeverity = num;
          else filter.severityNumber = num;
        }
        continue;
      }

      // Everything else → resource/log attribute.
      const first = this.pushValues(value)[0];
      if (first !== undefined) logAttributes[rawField] = first;
    }

    if (searchTerms.length > 0) filter.query = searchTerms.join(' ');
    if (serviceNames.length === 1) filter.serviceName = serviceNames[0];
    else if (serviceNames.length > 1) filter.serviceNames = serviceNames;
    if (severityTexts.length === 1) filter.severityText = severityTexts[0];
    else if (severityTexts.length > 1) filter.severityTexts = severityTexts;
    if (Object.keys(logAttributes).length > 0) filter.logAttributes = logAttributes;

    return filter;
  }

  /**
   * Recursively collect leaf ConditionNodes from a (possibly nested) filter.
   */
  private flattenConditions(node: FilterNode): ConditionNode[] {
    const out: ConditionNode[] = [];
    for (const c of node.conditions) {
      if (c.type === 'FILTER') {
        out.push(...this.flattenConditions(c));
      } else {
        out.push(c);
      }
    }
    return out;
  }

  /**
   * Normalize a condition value (scalar or array) into a string[], stripping
   * surrounding SQL/Lucene wildcards (`%`, `*`) that parsers add for LIKE/match
   * semantics — the structured log filter matches on the clean term.
   */
  private pushValues(value: unknown): string[] {
    const clean = (v: unknown): string => String(v).replace(/^[%*]+/, '').replace(/[%*]+$/, '');
    if (Array.isArray(value)) return value.map(clean);
    if (value === null || value === undefined) return [];
    return [clean(value)];
  }
}
