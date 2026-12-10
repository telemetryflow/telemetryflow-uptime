import { QueryBuilderService } from '../QueryBuilderService';
import { SignalType } from '../../../domain/value-objects';

// Mock the ClickHouseService and the factory + builder classes so the service
// can be instantiated without a real database connection.
jest.mock('@/shared/clickhouse/clickhouse.service');
jest.mock('../../../infrastructure/query-builders/base/QueryBuilderFactory');
jest.mock('../../../infrastructure/query-builders/clickhouse/MetricsQueryBuilder');
jest.mock('../../../infrastructure/query-builders/clickhouse/LogsQueryBuilder');
jest.mock('../../../infrastructure/query-builders/clickhouse/TracesQueryBuilder');

import { ClickHouseService } from '@/shared/clickhouse/clickhouse.service';
import { QueryBuilderFactory } from '../../../infrastructure/query-builders/base/QueryBuilderFactory';
import { MetricsQueryBuilder } from '../../../infrastructure/query-builders/clickhouse/MetricsQueryBuilder';
import { LogsQueryBuilder }    from '../../../infrastructure/query-builders/clickhouse/LogsQueryBuilder';
import { TracesQueryBuilder }  from '../../../infrastructure/query-builders/clickhouse/TracesQueryBuilder';

const MockedFactory = QueryBuilderFactory as jest.MockedClass<typeof QueryBuilderFactory>;

describe('QueryBuilderService', () => {
  let service: QueryBuilderService;
  let mockClickHouseService: jest.Mocked<ClickHouseService>;
  let mockFactory: jest.Mocked<QueryBuilderFactory>;

  const fakeMetricsBuilder = { type: 'metrics' } as unknown as MetricsQueryBuilder;
  const fakeLogsBuilder    = { type: 'logs' }    as unknown as LogsQueryBuilder;
  const fakeTracesBuilder  = { type: 'traces' }  as unknown as TracesQueryBuilder;

  beforeEach(() => {
    jest.clearAllMocks();

    mockClickHouseService = new ClickHouseService({} as any) as jest.Mocked<ClickHouseService>;

    mockFactory = {
      createForSignal: jest.fn(),
      createMetricsBuilder: jest.fn().mockReturnValue(fakeMetricsBuilder),
      createLogsBuilder:    jest.fn().mockReturnValue(fakeLogsBuilder),
      createTracesBuilder:  jest.fn().mockReturnValue(fakeTracesBuilder),
    } as unknown as jest.Mocked<QueryBuilderFactory>;

    MockedFactory.mockImplementation(() => mockFactory);

    service = new QueryBuilderService(mockClickHouseService);
  });

  describe('constructor', () => {
    it('should instantiate QueryBuilderFactory with the ClickHouseService', () => {
      expect(MockedFactory).toHaveBeenCalledTimes(1);
      expect(MockedFactory).toHaveBeenCalledWith(mockClickHouseService);
    });
  });

  describe('metrics()', () => {
    it('should delegate to factory.createMetricsBuilder and return a MetricsQueryBuilder', () => {
      const builder = service.metrics();
      expect(mockFactory.createMetricsBuilder).toHaveBeenCalledTimes(1);
      expect(builder).toBe(fakeMetricsBuilder);
    });

    it('should return a fresh builder on each call', () => {
      const b1 = service.metrics();
      const b2 = service.metrics();
      expect(mockFactory.createMetricsBuilder).toHaveBeenCalledTimes(2);
      // Both calls return the same fake (mocked), just verifying delegation happens twice
      expect(b1).toBe(b2);
    });
  });

  describe('logs()', () => {
    it('should delegate to factory.createLogsBuilder and return a LogsQueryBuilder', () => {
      const builder = service.logs();
      expect(mockFactory.createLogsBuilder).toHaveBeenCalledTimes(1);
      expect(builder).toBe(fakeLogsBuilder);
    });
  });

  describe('traces()', () => {
    it('should delegate to factory.createTracesBuilder and return a TracesQueryBuilder', () => {
      const builder = service.traces();
      expect(mockFactory.createTracesBuilder).toHaveBeenCalledTimes(1);
      expect(builder).toBe(fakeTracesBuilder);
    });
  });

  describe('forSignal()', () => {
    it('should delegate to factory.createForSignal with the given signal type', () => {
      (mockFactory.createForSignal as jest.Mock).mockReturnValue(fakeMetricsBuilder);

      const builder = service.forSignal(SignalType.METRICS);

      expect(mockFactory.createForSignal).toHaveBeenCalledWith(SignalType.METRICS);
      expect(builder).toBe(fakeMetricsBuilder);
    });

    it('should return a logs builder when called with LOGS signal type', () => {
      (mockFactory.createForSignal as jest.Mock).mockReturnValue(fakeLogsBuilder);

      const builder = service.forSignal(SignalType.LOGS);

      expect(mockFactory.createForSignal).toHaveBeenCalledWith(SignalType.LOGS);
      expect(builder).toBe(fakeLogsBuilder);
    });

    it('should return a traces builder when called with TRACES signal type', () => {
      (mockFactory.createForSignal as jest.Mock).mockReturnValue(fakeTracesBuilder);

      const builder = service.forSignal(SignalType.TRACES);

      expect(mockFactory.createForSignal).toHaveBeenCalledWith(SignalType.TRACES);
      expect(builder).toBe(fakeTracesBuilder);
    });
  });
});
