import { Test, TestingModule } from '@nestjs/testing';
import { RdsApiService, RDSInstanceSummary } from '../db-aws-rds-postgresql/infrastructure/aws/rds-api.service';
import { AwsClientFactory } from '../db-aws-rds-postgresql/infrastructure/aws/aws-client.factory';
import { RateLimiterService } from '../db-aws-rds-postgresql/infrastructure/aws/rate-limiter.service';

describe('RdsApiService', () => {
  let service: RdsApiService;
  let clientFactory: jest.Mocked<AwsClientFactory>;
  let rateLimiter: jest.Mocked<RateLimiterService>;

  const mockCredentialConfig = {
    region: 'us-east-1',
    accessKeyId: '***REDACTED-AWS-KEY***',
    secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  };

  const mockRDSClient = {
    send: jest.fn(),
  };

  const mockDBInstance = {
    DBInstanceIdentifier: 'prod-pg-primary-01',
    DBInstanceArn: 'arn:aws:rds:us-east-1:123456789012:db:prod-pg-primary-01',
    Engine: 'postgres',
    EngineVersion: '16.4',
    DBInstanceClass: 'db.r6g.xlarge',
    DBInstanceStatus: 'available',
    AllocatedStorage: 500,
    StorageType: 'gp3',
    StorageEncrypted: true,
    MultiAZ: true,
    AvailabilityZone: 'us-east-1a',
    Endpoint: { Address: 'prod-pg-primary-01.xxx.us-east-1.rds.amazonaws.com', Port: 5432 },
    BackupRetentionPeriod: 7,
    PreferredBackupWindow: '03:00-04:00',
    PreferredMaintenanceWindow: 'sun:04:00-sun:05:00',
    AutoMinorVersionUpgrade: true,
    ReadReplicaSourceDBInstanceIdentifier: undefined,
    ReadReplicaDBInstanceIdentifiers: ['prod-pg-replica-01'],
    EnabledCloudwatchLogsExports: ['postgresql'],
    PerformanceInsightsEnabled: true,
    PerformanceInsightsRetentionPeriod: 7,
    DeletionProtection: true,
    MaxAllocatedStorage: 1000,
    StorageThroughput: 125,
    VpcSecurityGroups: [{ VpcSecurityGroupId: 'sg-123', Status: 'active' }],
    DBParameterGroups: [{ DBParameterGroupName: 'default.postgres16', ParameterApplyStatus: 'in-sync' }],
    TagList: [{ Key: 'Environment', Value: 'production' }],
    InstanceCreateTime: new Date('2025-06-15'),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RdsApiService,
        {
          provide: AwsClientFactory,
          useValue: {
            getRDSClient: jest.fn().mockResolvedValue(mockRDSClient),
          },
        },
        {
          provide: RateLimiterService,
          useValue: {
            acquireToken: jest.fn().mockResolvedValue(undefined),
          },
        },
      ],
    }).compile();

    service = module.get(RdsApiService);
    clientFactory = module.get(AwsClientFactory);
    rateLimiter = module.get(RateLimiterService);

    mockRDSClient.send.mockReset();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  // ---------------------------------------------------------------------------
  // describeInstances
  // ---------------------------------------------------------------------------

  describe('describeInstances()', () => {
    it('should return PostgreSQL instances', async () => {
      mockRDSClient.send.mockResolvedValue({
        DBInstances: [mockDBInstance],
      });

      const instances = await service.describeInstances(mockCredentialConfig);

      expect(instances).toHaveLength(1);
      expect(instances[0].dbInstanceIdentifier).toBe('prod-pg-primary-01');
      expect(instances[0].engine).toBe('postgres');
      expect(instances[0].multiAZ).toBe(true);
    });

    it('should filter by engine', async () => {
      mockRDSClient.send.mockResolvedValue({
        DBInstances: [
          mockDBInstance,
          { ...mockDBInstance, DBInstanceIdentifier: 'mysql-01', Engine: 'mysql' },
        ],
      });

      const instances = await service.describeInstances(mockCredentialConfig, { engine: 'postgres' });

      expect(instances).toHaveLength(1);
      expect(instances[0].engine).toBe('postgres');
    });

    it('should filter by specific instance identifier', async () => {
      mockRDSClient.send.mockResolvedValue({
        DBInstances: [mockDBInstance],
      });

      const instances = await service.describeInstances(mockCredentialConfig, {
        dbInstanceIdentifier: 'prod-pg-primary-01',
      });

      expect(instances).toHaveLength(1);
    });

    it('should handle empty results', async () => {
      mockRDSClient.send.mockResolvedValue({
        DBInstances: [],
      });

      const instances = await service.describeInstances(mockCredentialConfig);

      expect(instances).toHaveLength(0);
    });

    it('should handle pagination via Marker', async () => {
      mockRDSClient.send
        .mockResolvedValueOnce({
          DBInstances: [mockDBInstance],
          Marker: 'next-page-token',
        })
        .mockResolvedValueOnce({
          DBInstances: [{ ...mockDBInstance, DBInstanceIdentifier: 'prod-pg-primary-02' }],
        });

      const instances = await service.describeInstances(mockCredentialConfig);

      expect(instances).toHaveLength(2);
      expect(mockRDSClient.send).toHaveBeenCalledTimes(2);
    });
  });

  // ---------------------------------------------------------------------------
  // describeInstance
  // ---------------------------------------------------------------------------

  describe('describeInstance()', () => {
    it('should return a single instance', async () => {
      mockRDSClient.send.mockResolvedValue({
        DBInstances: [mockDBInstance],
      });

      const instance = await service.describeInstance(mockCredentialConfig, 'prod-pg-primary-01');

      expect(instance).toBeDefined();
      expect(instance?.dbInstanceIdentifier).toBe('prod-pg-primary-01');
    });

    it('should return null when not found', async () => {
      mockRDSClient.send.mockResolvedValue({
        DBInstances: [],
      });

      const instance = await service.describeInstance(mockCredentialConfig, 'non-existent');

      expect(instance).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // parsePostgresLog
  // ---------------------------------------------------------------------------

  describe('parsePostgresLog()', () => {
    it('should parse RDS PostgreSQL log format', () => {
      const rawLog = `2026-01-15 10:30:45 UTC:127.0.0.1(54321):myuser@mydb:[12345]:LOG:  duration: 42.567 ms  statement: SELECT * FROM users WHERE id = 1`;

      const entries = service.parsePostgresLog(rawLog);

      expect(entries).toHaveLength(1);
      expect(entries[0].timestamp).toBe('2026-01-15 10:30:45 UTC');
      expect(entries[0].user).toBe('myuser');
      expect(entries[0].database).toBe('mydb');
      expect(entries[0].pid).toBe(12345);
      expect(entries[0].logLevel).toBe('LOG');
      expect(entries[0].durationMs).toBe(42.567);
      expect(entries[0].query).toBe('SELECT * FROM users WHERE id = 1');
    });

    it('should handle multi-line log entries with DETAIL', () => {
      const rawLog = [
        '2026-01-15 10:30:45 UTC:127.0.0.1(54321):myuser@mydb:[12345]:ERROR:  duplicate key value violates unique constraint',
        'DETAIL: Key (email)=(test@example.com) already exists.',
      ].join('\n');

      const entries = service.parsePostgresLog(rawLog);

      expect(entries).toHaveLength(1);
      expect(entries[0].logLevel).toBe('ERROR');
      expect(entries[0].detail).toBe('Key (email)=(test@example.com) already exists.');
    });

    it('should handle empty log input', () => {
      const entries = service.parsePostgresLog('');
      expect(entries).toHaveLength(0);
    });

    it('should skip blank lines', () => {
      const rawLog = '\n\n2026-01-15 10:30:45 UTC:127.0.0.1(54321):myuser@mydb:[12345]:LOG:  test message\n\n';
      const entries = service.parsePostgresLog(rawLog);
      expect(entries).toHaveLength(1);
    });
  });
});
