import { Test, TestingModule } from '@nestjs/testing';
import { CommandBus, QueryBus, CqrsModule } from '@nestjs/cqrs';
import { RegisterInstanceCommand } from '../db-aws-rds-postgresql/application/commands/register-instance.command';
import { UpdateInstanceCommand } from '../db-aws-rds-postgresql/application/commands/update-instance.command';
import { DeleteInstanceCommand } from '../db-aws-rds-postgresql/application/commands/delete-instance.command';
import { GetInstancesQuery } from '../db-aws-rds-postgresql/application/queries/get-instances.query';
import { GetInstanceByIdQuery } from '../db-aws-rds-postgresql/application/queries/get-instance-by-id.query';
import { DiscoverInstancesQuery } from '../db-aws-rds-postgresql/application/queries/discover-instances.query';
import { GetReplicasQuery } from '../db-aws-rds-postgresql/application/queries/get-replicas.query';
import { RdsPostgresqlInstance } from '../db-aws-rds-postgresql/domain/entities/rds-postgresql-instance.entity';

describe('Instance CQRS Handlers (Integration)', () => {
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

  const mockInstance = RdsPostgresqlInstance.register({
    organizationId: 'a0000000-0000-0000-0000-000000000001',
    credentialId: 'cred-001',
    dbInstanceIdentifier: 'prod-pg-primary-01',
    dbInstanceArn: 'arn:aws:rds:us-east-1:123456789012:db:prod-pg-primary-01',
    engine: 'postgres',
    engineVersion: '16.4',
    dbInstanceClass: 'db.r6g.xlarge',
    allocatedStorage: 500,
    storageType: 'gp3',
    storageEncrypted: true,
    multiAz: true,
    availabilityZone: 'us-east-1a',
    endpointAddress: 'prod-pg-primary-01.xxx.us-east-1.rds.amazonaws.com',
    endpointPort: 5432,
  });

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      imports: [CqrsModule],
      providers: [
        { provide: 'AwsCredentialRepository', useValue: mockCredentialRepo },
        { provide: 'RDSPostgreSQLInstanceRepository', useValue: mockInstanceRepo },
      ],
    }).compile();

    commandBus = module.get(CommandBus);
    queryBus = module.get(QueryBus);

    jest.clearAllMocks();
  });

  it('should have CommandBus and QueryBus defined', () => {
    expect(commandBus).toBeDefined();
    expect(queryBus).toBeDefined();
  });

  // ---------------------------------------------------------------------------
  // RegisterInstanceCommand
  // ---------------------------------------------------------------------------

  describe('RegisterInstanceCommand', () => {
    it('should construct with correct parameters', () => {
      const command = new RegisterInstanceCommand(
        'a0000000-0000-0000-0000-000000000001',
        'cred-001',
        'prod-pg-primary-01',
        'Production Primary',
        undefined,
        undefined,
      );

      expect(command.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
      expect(command.credentialId).toBe('cred-001');
      expect(command.dbInstanceIdentifier).toBe('prod-pg-primary-01');
      expect(command.displayName).toBe('Production Primary');
    });
  });

  // ---------------------------------------------------------------------------
  // UpdateInstanceCommand
  // ---------------------------------------------------------------------------

  describe('UpdateInstanceCommand', () => {
    it('should construct with correct parameters', () => {
      const command = new UpdateInstanceCommand(
        'inst-001',
        'a0000000-0000-0000-0000-000000000001',
        'Updated Display Name',
        true,
        undefined,
      );

      expect(command.instanceId).toBe('inst-001');
      expect(command.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
      expect(command.displayName).toBe('Updated Display Name');
      expect(command.collectionEnabled).toBe(true);
    });
  });

  // ---------------------------------------------------------------------------
  // DeleteInstanceCommand
  // ---------------------------------------------------------------------------

  describe('DeleteInstanceCommand', () => {
    it('should construct with correct parameters', () => {
      const command = new DeleteInstanceCommand('inst-001', 'a0000000-0000-0000-0000-000000000001');

      expect(command.instanceId).toBe('inst-001');
      expect(command.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
    });
  });

  // ---------------------------------------------------------------------------
  // GetInstancesQuery
  // ---------------------------------------------------------------------------

  describe('GetInstancesQuery', () => {
    it('should construct with filter parameters', () => {
      const query = new GetInstancesQuery(
        'a0000000-0000-0000-0000-000000000001',
        'available',
        '16.4',
        'us-east-1',
        1,
        20,
      );

      expect(query.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
      expect(query.status).toBe('available');
      expect(query.engineVersion).toBe('16.4');
      expect(query.region).toBe('us-east-1');
    });

    it('should construct without filter parameters', () => {
      const query = new GetInstancesQuery('a0000000-0000-0000-0000-000000000001');

      expect(query.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
      expect(query.status).toBeUndefined();
    });
  });

  // ---------------------------------------------------------------------------
  // GetInstanceByIdQuery
  // ---------------------------------------------------------------------------

  describe('GetInstanceByIdQuery', () => {
    it('should construct with correct parameters', () => {
      const query = new GetInstanceByIdQuery('inst-001', 'a0000000-0000-0000-0000-000000000001');

      expect(query.instanceId).toBe('inst-001');
      expect(query.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
    });
  });

  // ---------------------------------------------------------------------------
  // DiscoverInstancesQuery
  // ---------------------------------------------------------------------------

  describe('DiscoverInstancesQuery', () => {
    it('should construct with credential ID', () => {
      const query = new DiscoverInstancesQuery('a0000000-0000-0000-0000-000000000001', 'cred-001');

      expect(query.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
      expect(query.credentialId).toBe('cred-001');
    });
  });

  // ---------------------------------------------------------------------------
  // GetReplicasQuery
  // ---------------------------------------------------------------------------

  describe('GetReplicasQuery', () => {
    it('should construct with correct parameters', () => {
      const query = new GetReplicasQuery('inst-001', 'a0000000-0000-0000-0000-000000000001');

      expect(query.instanceId).toBe('inst-001');
      expect(query.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
    });
  });

  // ---------------------------------------------------------------------------
  // Domain entity behavior
  // ---------------------------------------------------------------------------

  describe('RdsPostgresqlInstance domain entity', () => {
    it('should identify as primary', () => {
      expect(mockInstance.isReadReplica).toBe(false);
    });

    it('should detect read replicas', () => {
      const replica = RdsPostgresqlInstance.register({
        organizationId: 'a0000000-0000-0000-0000-000000000001',
        credentialId: 'cred-001',
        dbInstanceIdentifier: 'prod-pg-replica-01',
        dbInstanceArn: 'arn:aws:rds:us-east-1:123456789012:db:prod-pg-replica-01',
        engine: 'postgres',
        readReplicaSourceIdentifier: 'prod-pg-primary-01',
      });

      expect(replica.isReadReplica).toBe(true);
    });

    it('should validate status transitions', () => {
      mockInstance.updateStatus('modifying');
      expect(mockInstance.dbInstanceStatus).toBe('modifying');

      // Invalid transition should be ignored
      mockInstance.updateStatus('creating');
      expect(mockInstance.dbInstanceStatus).toBe('modifying');
    });

    it('should detect healthy state', () => {
      const healthy = RdsPostgresqlInstance.register({
        organizationId: 'a0000000-0000-0000-0000-000000000001',
        credentialId: 'cred-001',
        dbInstanceIdentifier: 'test',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
        dbInstanceStatus: 'available',
      });

      expect(healthy.isHealthy).toBe(true);
    });

    it('should detect unhealthy state', () => {
      const unhealthy = RdsPostgresqlInstance.register({
        organizationId: 'a0000000-0000-0000-0000-000000000001',
        credentialId: 'cred-001',
        dbInstanceIdentifier: 'test',
        dbInstanceArn: 'arn:test',
        engine: 'postgres',
        dbInstanceStatus: 'failed',
      });

      expect(unhealthy.isHealthy).toBe(false);
    });

    it('should emit domain events on registration', () => {
      const events = mockInstance.getDomainEvents();
      expect(events.length).toBeGreaterThan(0);
      expect(events[0]).toHaveProperty('eventName', 'InstanceRegistered');
    });
  });
});
