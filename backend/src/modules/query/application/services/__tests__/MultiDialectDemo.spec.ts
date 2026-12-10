import { QueryParserService } from '../QueryParserService';
import { QueryDialect } from '../../../domain/types/tfql.types';
import {
  TfqlLexer,
  TfqlParser,
  DialectDetector,
  PromqlParser,
  ElasticParser,
  KafkaqlParser,
  NrqlParser,
  DatadogParser,
  SplunkParser,
} from '../../../infrastructure/parsers';

/**
 * Runtime demo: drive one realistic log query per dialect through the SAME
 * QueryParserService the controller uses, and assert the resulting
 * LogsQueryFilter is coherent. Prints each translation so a human can eyeball it.
 */
describe('Multi-dialect logs query — runtime demo', () => {
  const service = new QueryParserService(
    new DialectDetector(),
    new TfqlParser(new TfqlLexer()),
    new PromqlParser(),
    new ElasticParser(),
    new KafkaqlParser(),
    new NrqlParser(),
    new DatadogParser(),
    new SplunkParser(),
  );

  const cases: Array<{ dialect: QueryDialect; query: string }> = [
    { dialect: QueryDialect.TFQL, query: 'FETCH logs WHERE service_name = "checkout" AND severity_text = "error"' },
    { dialect: QueryDialect.PROMQL, query: 'log_lines{job="checkout", level="error"}' },
    { dialect: QueryDialect.ELASTICSEARCH, query: '{"query":{"bool":{"must":[{"match":{"service_name":"checkout"}},{"match":{"severity_text":"error"}}]}}}' },
    { dialect: QueryDialect.KAFKA, query: "SELECT * FROM logs WHERE SERVICE_NAME='checkout' AND LEVEL='error' EMIT CHANGES;" },
    { dialect: QueryDialect.NRQL, query: "SELECT * FROM Log WHERE service = 'checkout' AND level = 'error' SINCE 1 hour ago" },
    { dialect: QueryDialect.DATADOG, query: 'service:checkout status:error' },
    { dialect: QueryDialect.SPLUNK, query: 'search service=checkout level=error | head 100' },
  ];

  it.each(cases)('$dialect → coherent LogsQueryFilter', ({ dialect, query }) => {
    const detected = service.detect(query);
    const filter = service.parseToLogsFilter(query, dialect);

    // eslint-disable-next-line no-console
    console.log(
      `\n[${dialect.toUpperCase()}] auto-detect=${detected}\n  in : ${query}\n  out: ${JSON.stringify(filter)}`,
    );

    // Every dialect in this set targets service=checkout, severity=error.
    expect(filter.serviceName).toBe('checkout');
    expect((filter.severityText ?? '').toLowerCase()).toBe('error');
  });
});
