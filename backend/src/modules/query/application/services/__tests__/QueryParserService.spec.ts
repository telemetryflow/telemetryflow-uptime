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
 * Integration spec for the multi-dialect logs query surface. Exercises the
 * real parsers (no mocks) through the orchestrator to prove that a raw query
 * in each supported dialect lands in a coherent LogsQueryFilter.
 */
describe('QueryParserService', () => {
  let service: QueryParserService;

  beforeEach(() => {
    const detector = new DialectDetector();
    service = new QueryParserService(
      detector,
      new TfqlParser(new TfqlLexer()),
      new PromqlParser(),
      new ElasticParser(),
      new KafkaqlParser(),
      new NrqlParser(),
      new DatadogParser(),
      new SplunkParser(),
    );
  });

  describe('detect', () => {
    it('detects Splunk SPL by pipe command', () => {
      expect(service.detect('index=main error | head 100')).toBe(QueryDialect.SPLUNK);
    });

    it('detects NRQL by FROM Log + SINCE', () => {
      expect(
        service.detect("SELECT * FROM Log WHERE message LIKE '%err%' SINCE 1 hour ago"),
      ).toBe(QueryDialect.NRQL);
    });

    it('detects Kafka KSQL by EMIT CHANGES', () => {
      expect(
        service.detect("SELECT * FROM logs WHERE level='ERROR' EMIT CHANGES;"),
      ).toBe(QueryDialect.KAFKA);
    });

    it('detects Datadog colon syntax', () => {
      expect(service.detect('service:api-gateway status:error')).toBe(QueryDialect.DATADOG);
    });
  });

  describe('parseToLogsFilter — Datadog', () => {
    it('maps service + status into structured filter', () => {
      const filter = service.parseToLogsFilter(
        'service:api-gateway status:error',
        QueryDialect.DATADOG,
      );
      expect(filter.serviceName).toBe('api-gateway');
      expect(filter.severityText).toBe('error');
    });
  });

  describe('parseToLogsFilter — TFQL bare filter (no FETCH prefix)', () => {
    it('parses a single quoted service condition from a deep-link ?q= param', () => {
      const filter = service.parseToLogsFilter(
        'service:"tfo-agent"',
        QueryDialect.TFQL,
      );
      expect(filter.serviceName).toBe('tfo-agent');
    });

    it('parses AND-combined host + severity resource conditions', () => {
      const filter = service.parseToLogsFilter(
        'resource.host.name:"tfo-agent" AND severity:error',
        QueryDialect.TFQL,
      );
      expect(filter.severityText).toBe('error');
      expect(filter.logAttributes?.['resource.host.name']).toBe('tfo-agent');
    });
  });

  describe('parseToLogsFilter — NRQL', () => {
    it('maps a full-text LIKE into the query field', () => {
      const filter = service.parseToLogsFilter(
        "SELECT * FROM Log WHERE message LIKE '%timeout%'",
        QueryDialect.NRQL,
      );
      expect(filter.query).toContain('timeout');
    });
  });

  describe('parseToLogsFilter — Splunk', () => {
    it('maps a key=value service filter', () => {
      const filter = service.parseToLogsFilter(
        'service=checkout level=error',
        QueryDialect.SPLUNK,
      );
      expect(filter.serviceName).toBe('checkout');
      expect(filter.severityText).toBe('error');
    });
  });

  describe('parseToLogsFilter — Kafka KSQL', () => {
    it('maps a WHERE clause into structured fields', () => {
      const filter = service.parseToLogsFilter(
        "SELECT * FROM logs WHERE SERVICE_NAME='payments' AND LEVEL='WARN' EMIT CHANGES;",
        QueryDialect.KAFKA,
      );
      expect(filter.serviceName).toBe('payments');
      expect(filter.severityText).toBe('WARN');
    });
  });

  describe('parseToLogsFilter — auto-detect', () => {
    it('resolves dialect when not provided', () => {
      const filter = service.parseToLogsFilter('service:api status:error');
      expect(filter.serviceName).toBe('api');
    });
  });
});
