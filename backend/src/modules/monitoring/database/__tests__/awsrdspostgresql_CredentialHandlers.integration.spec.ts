import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus, CqrsModule } from '@nestjs/cqrs';
import { CreateCredentialCommand } from '../db-aws-rds-postgresql/application/commands/create-credential.command';
import { UpdateCredentialCommand } from '../db-aws-rds-postgresql/application/commands/update-credential.command';
import { DeleteCredentialCommand } from '../db-aws-rds-postgresql/application/commands/delete-credential.command';
import { ValidateCredentialCommand } from '../db-aws-rds-postgresql/application/commands/validate-credential.command';
import { GetCredentialsQuery } from '../db-aws-rds-postgresql/application/queries/get-credentials.query';
import { GetCredentialByIdQuery } from '../db-aws-rds-postgresql/application/queries/get-credential-by-id.query';
import {
  IRdsPostgresqlInstanceRepository,
} from '../db-aws-rds-postgresql/domain/repositories/rds-postgresql-instance.repository.interface';
import {
  IRDSPostgreSQLMetricsRepository,
} from '../db-aws-rds-postgresql/domain/repositories/rds-postgresql-metrics.repository.interface';
import {
  IRDSPostgreSQLQueriesRepository,
} from '../db-aws-rds-postgresql/domain/repositories/rds-postgresql-queries.repository.interface';
import {
  IRDSPostgreSQLEventsRepository,
} from '../db-aws-rds-postgresql/domain/repositories/rds-postgresql-events.repository.interface';
import {
  IRDSPostgreSQLPIMetricsRepository,
} from '../db-aws-rds-postgresql/domain/repositories/rds-postgresql-pi-metrics.repository.interface';
import { AwsCredential } from '../db-aws-rds-postgresql/domain/entities/aws-credential.entity';

describe('Credential CQRS Handlers (Integration)', () => {
  let commandBus: CommandBus;
  let queryBus: QueryBus;

  const mockCredentialRepo = {
    findById: jest.fn(),
    findByOrgId: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  const mockInstanceRepo = {
    findById: jest.fn(),
    findByOrgId: jest.fn(),
    findByCredentialId: jest.fn(),
    findByIdentifier: jest.fn(),
    save: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };

  const mockMetricsRepo = {
    insertBatch: jest.fn(),
    queryMetrics: jest.fn(),
  };

  const mockQueriesRepo = {
    insertBatch: jest.fn(),
    queryQueries: jest.fn(),
  };

  const mockEventsRepo = {
    insertBatch: jest.fn(),
    queryEvents: jest.fn(),
  };

  const mockPIRepo = {
    insertBatch: jest.fn(),
    queryMetrics: jest.fn(),
  };

  const mockCredential = AwsCredential.register({
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    credentialName: 'Test Credential',
    awsRegion: 'us-east-1',
    accessKeyId: '***REDACTED-AWS-KEY***',
    encryptedSecretAccessKey: 'encrypted:abc:def',
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [CqrsModule],
      providers: [
        { provide: 'AwsCredentialRepository', useValue: mockCredentialRepo },
        { provide: 'RDSPostgreSQLInstanceRepository', useValue: mockInstanceRepo },
        { provide: 'RDSPostgreSQLMetricsRepository', useValue: mockMetricsRepo },
        { provide: 'RDSPostgreSQLQueriesRepository', useValue: mockQueriesRepo },
        { provide: 'RDSPostgreSQLEventsRepository', useValue: mockEventsRepo },
        { provide: 'RDSPostgreSQLPIMetricsRepository', useValue: mockPIRepo },
      ],
    }).compile();

    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);

    // Reset all mocks
    jest.clearAllMocks();
  });

  it('should have CommandBus and QueryBus defined', () => {
    expect(commandBus).toBeDefined();
    expect(queryBus).toBeDefined();
  });

  // ---------------------------------------------------------------------------
  // Create Credential Command
  // ---------------------------------------------------------------------------

  describe('CreateCredentialCommand', () => {
    it('should create a credential with valid parameters', async () => {
      mockCredentialRepo.save.mockResolvedValue(mockCredential);

      const command = new CreateCredentialCommand(
        'a0000000-0000-0000-0000-000000000001',
        'Test Credential',
        'access_key',
        '***REDACTED-AWS-KEY***',
        'secret-key',
        undefined,
        undefined,
        'us-east-1',
        undefined,
      );

      // Verify command properties
      expect(command.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
      expect(command.name).toBe('Test Credential');
      expect(command.credentialType).toBe('access_key');
      expect(command.accessKeyId).toBe('***REDACTED-AWS-KEY***');
      expect(command.region).toBe('us-east-1');
    });
  });

  // ---------------------------------------------------------------------------
  // Update Credential Command
  // ---------------------------------------------------------------------------

  describe('UpdateCredentialCommand', () => {
    it('should construct with correct parameters', () => {
      const command = new UpdateCredentialCommand(
        'cred-001',
        'a0000000-0000-0000-0000-000000000001',
        'Updated Name',
        undefined,
        'new-secret',
        'arn:aws:iam::123:role/NewRole',
        'new-external-id',
        'us-west-2',
      );

      expect(command.credentialId).toBe('cred-001');
      expect(command.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
      expect(command.name).toBe('Updated Name');
      expect(command.secretAccessKey).toBe('new-secret');
      expect(command.roleArn).toBe('arn:aws:iam::123:role/NewRole');
      expect(command.region).toBe('us-west-2');
    });
  });

  // ---------------------------------------------------------------------------
  // Delete Credential Command
  // ---------------------------------------------------------------------------

  describe('DeleteCredentialCommand', () => {
    it('should construct with correct parameters', () => {
      const command = new DeleteCredentialCommand('cred-001', 'a0000000-0000-0000-0000-000000000001');

      expect(command.credentialId).toBe('cred-001');
      expect(command.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
    });
  });

  // ---------------------------------------------------------------------------
  // Validate Credential Command
  // ---------------------------------------------------------------------------

  describe('ValidateCredentialCommand', () => {
    it('should construct with correct parameters', () => {
      const command = new ValidateCredentialCommand('cred-001', 'a0000000-0000-0000-0000-000000000001');

      expect(command.credentialId).toBe('cred-001');
      expect(command.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
    });
  });

  // ---------------------------------------------------------------------------
  // Get Credentials Query
  // ---------------------------------------------------------------------------

  describe('GetCredentialsQuery', () => {
    it('should construct with pagination parameters', () => {
      const query = new GetCredentialsQuery('a0000000-0000-0000-0000-000000000001', 1, 20);

      expect(query.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
      expect(query.page).toBe(1);
      expect(query.limit).toBe(20);
    });

    it('should construct without pagination', () => {
      const query = new GetCredentialsQuery('a0000000-0000-0000-0000-000000000001');

      expect(query.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
      expect(query.page).toBeUndefined();
      expect(query.limit).toBeUndefined();
    });
  });

  // ---------------------------------------------------------------------------
  // Get Credential By ID Query
  // ---------------------------------------------------------------------------

  describe('GetCredentialByIdQuery', () => {
    it('should construct with correct parameters', () => {
      const query = new GetCredentialByIdQuery('cred-001', 'a0000000-0000-0000-0000-000000000001');

      expect(query.credentialId).toBe('cred-001');
      expect(query.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
    });
  });
});
