import { Test, TestingModule } from '@nestjs/testing';
import { EventBus } from '@nestjs/cqrs';
import { BadRequestException } from '@nestjs/common';
import { RegisterInstanceHandler } from '../db-postgresql/application/handlers/RegisterInstance.handler';
import { RegisterInstanceCommand } from '../db-postgresql/application/commands/RegisterInstance.command';
import { DATABASE_INSTANCE_REPOSITORY } from '../db-postgresql/domain/repositories';
import { EncryptionAdapter } from '../db-postgresql/infrastructure/services/EncryptionAdapter';
import { DatabaseInstance } from '../db-postgresql/domain/aggregates/DatabaseInstance';
import { InstanceRegisteredEvent } from '../db-postgresql/domain/events';

describe('RegisterInstanceHandler', () => {
  let handler: RegisterInstanceHandler;
  let instanceRepo: {
    findByName: jest.Mock;
    save: jest.Mock;
    findById: jest.Mock;
    findByOrgId: jest.Mock;
    findByStatus: jest.Mock;
    delete: jest.Mock;
  };
  let encryption: { encrypt: jest.Mock; decrypt: jest.Mock; mask: jest.Mock };
  let eventBus: { publish: jest.Mock };

  beforeEach(async () => {
    instanceRepo = {
      findByName: jest.fn().mockResolvedValue(null),
      save: jest.fn(),
      findById: jest.fn(),
      findByOrgId: jest.fn(),
      findByStatus: jest.fn(),
      delete: jest.fn(),
    };

    encryption = {
      encrypt: jest.fn().mockReturnValue('encrypted-password-value'),
      decrypt: jest.fn(),
      mask: jest.fn().mockReturnValue('***'),
    };

    eventBus = {
      publish: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RegisterInstanceHandler,
        { provide: DATABASE_INSTANCE_REPOSITORY, useValue: instanceRepo },
        { provide: EncryptionAdapter, useValue: encryption },
        { provide: EventBus, useValue: eventBus },
      ],
    }).compile();

    handler = module.get<RegisterInstanceHandler>(RegisterInstanceHandler);
  });

  // ---------------------------------------------------------------------------
  // Happy path
  // ---------------------------------------------------------------------------

  describe('successful registration', () => {
    it('should register an instance with valid data', async () => {
      const command = new RegisterInstanceCommand(
        'prod-pg-01',
        'Production PostgreSQL',
        'db.example.com',
        5432,
        'admin',
        's3cret',
        'mydb',
        'require',
        undefined, // sslConfig
        { metricsIntervalSeconds: 15 },
        'aws-rds',
        'us-east-1',
        [],
        'a0000000-0000-0000-0000-000000000001',
        'ws-001',
        'tenant-001',
      );

      instanceRepo.save.mockImplementation(async (inst: DatabaseInstance) => inst);

      const result = await handler.execute(command);

      expect(result).toBeDefined();
      expect(result.name).toBe('prod-pg-01');
      expect(result.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
      expect(result.type).toBe('postgresql');
    });

    it('should call encryption.encrypt with the plaintext password', async () => {
      const command = new RegisterInstanceCommand(
        'prod-pg-02',
        undefined,
        'db.example.com',
        5432,
        'admin',
        'my-password',
        'mydb',
        'disable',
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        'a0000000-0000-0000-0000-000000000001',
        undefined,
        undefined,
      );

      instanceRepo.save.mockImplementation(async (inst: DatabaseInstance) => inst);

      await handler.execute(command);

      expect(encryption.encrypt).toHaveBeenCalledWith('my-password');
    });

    it('should not call encrypt when password is empty string', async () => {
      const command = new RegisterInstanceCommand(
        'no-pass-instance',
        undefined,
        'db.example.com',
        5432,
        'admin',
        '', // empty password
        'mydb',
        'disable',
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        'a0000000-0000-0000-0000-000000000001',
        undefined,
        undefined,
      );

      instanceRepo.save.mockImplementation(async (inst: DatabaseInstance) => inst);

      await handler.execute(command);

      // Empty string is falsy, so encrypt should not be called
      expect(encryption.encrypt).not.toHaveBeenCalled();
    });

    it('should save the instance via the repository', async () => {
      const command = new RegisterInstanceCommand(
        'save-test',
        undefined,
        'db.example.com',
        5432,
        'admin',
        'pass',
        'mydb',
        'disable',
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        'a0000000-0000-0000-0000-000000000001',
        undefined,
        undefined,
      );

      instanceRepo.save.mockImplementation(async (inst: DatabaseInstance) => inst);

      await handler.execute(command);

      expect(instanceRepo.save).toHaveBeenCalledTimes(1);
      const savedArg = instanceRepo.save.mock.calls[0][0] as DatabaseInstance;
      expect(savedArg).toBeInstanceOf(DatabaseInstance);
      expect(savedArg.name).toBe('save-test');
      expect(savedArg.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
    });

    it('should publish InstanceRegisteredEvent', async () => {
      const command = new RegisterInstanceCommand(
        'event-test',
        'Event Test',
        'db.example.com',
        5432,
        'admin',
        'pass',
        'mydb',
        'disable',
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        'a0000000-0000-0000-0000-000000000001',
        undefined,
        undefined,
      );

      instanceRepo.save.mockImplementation(async (inst: DatabaseInstance) => inst);

      await handler.execute(command);

      expect(eventBus.publish).toHaveBeenCalledTimes(1);
      const publishedEvent = eventBus.publish.mock.calls[0][0];
      expect(publishedEvent).toBeInstanceOf(InstanceRegisteredEvent);
      expect(publishedEvent.name).toBe('event-test');
      expect(publishedEvent.host).toBe('db.example.com');
      expect(publishedEvent.port).toBe(5432);
      expect(publishedEvent.organizationId).toBe('a0000000-0000-0000-0000-000000000001');
    });
  });

  // ---------------------------------------------------------------------------
  // Duplicate rejection
  // ---------------------------------------------------------------------------

  describe('duplicate name rejection', () => {
    it('should reject when an instance with the same name already exists in the org', async () => {
      const existingInstance = DatabaseInstance.reconstitute({
        id: 'existing-id',
        name: 'duplicate-name',
        type: 'postgresql',
        connectionConfig: {
          host: 'old-host',
          port: 5432,
          username: 'admin',
          tlsEnabled: false,
        },
        collectionConfig: {},
        status: 'healthy',
        organizationId: 'a0000000-0000-0000-0000-000000000001',
      });

      instanceRepo.findByName.mockResolvedValue(existingInstance);

      const command = new RegisterInstanceCommand(
        'duplicate-name',
        undefined,
        'new-host',
        5432,
        'admin',
        'pass',
        'mydb',
        'disable',
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        'a0000000-0000-0000-0000-000000000001',
        undefined,
        undefined,
      );

      await expect(handler.execute(command)).rejects.toThrow(BadRequestException);
      await expect(handler.execute(command)).rejects.toThrow(
        /already exists/,
      );
    });

    it('should allow same name in different organizations', async () => {
      const command = new RegisterInstanceCommand(
        'shared-name',
        undefined,
        'db.example.com',
        5432,
        'admin',
        'pass',
        'mydb',
        'disable',
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        'a0000000-0000-0000-0000-000000000001',
        undefined,
        undefined,
      );

      // findByName returns null (no conflict in this org)
      instanceRepo.findByName.mockResolvedValue(null);
      instanceRepo.save.mockImplementation(async (inst: DatabaseInstance) => inst);

      const result = await handler.execute(command);

      expect(result).toBeDefined();
      expect(result.name).toBe('shared-name');
    });
  });

  // ---------------------------------------------------------------------------
  // Connection config
  // ---------------------------------------------------------------------------

  describe('connection config encryption', () => {
    it('should store the encrypted password in connectionConfig', async () => {
      const command = new RegisterInstanceCommand(
        'encrypt-test',
        undefined,
        'db.example.com',
        5432,
        'admin',
        'plaintext-pass',
        'mydb',
        'require',
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        'a0000000-0000-0000-0000-000000000001',
        undefined,
        undefined,
      );

      instanceRepo.save.mockImplementation(async (inst: DatabaseInstance) => inst);

      const result = await handler.execute(command);

      expect(result.connectionConfig.encryptedPassword).toBe('encrypted-password-value');
    });

    it('should detect TLS enabled when sslmode is not disable', async () => {
      const command = new RegisterInstanceCommand(
        'tls-test',
        undefined,
        'db.example.com',
        5432,
        'admin',
        'pass',
        'mydb',
        'verify-full',
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        'a0000000-0000-0000-0000-000000000001',
        undefined,
        undefined,
      );

      instanceRepo.save.mockImplementation(async (inst: DatabaseInstance) => inst);

      const result = await handler.execute(command);

      expect(result.connectionConfig.tlsEnabled).toBe(true);
    });

    it('should detect TLS disabled when sslmode is disable', async () => {
      const command = new RegisterInstanceCommand(
        'no-tls-test',
        undefined,
        'db.example.com',
        5432,
        'admin',
        'pass',
        'mydb',
        'disable',
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        'a0000000-0000-0000-0000-000000000001',
        undefined,
        undefined,
      );

      instanceRepo.save.mockImplementation(async (inst: DatabaseInstance) => inst);

      const result = await handler.execute(command);

      expect(result.connectionConfig.tlsEnabled).toBe(false);
    });
  });

  // ---------------------------------------------------------------------------
  // Domain events
  // ---------------------------------------------------------------------------

  describe('domain event publishing', () => {
    it('should clear domain events after publishing', async () => {
      const command = new RegisterInstanceCommand(
        'clear-events-test',
        undefined,
        'db.example.com',
        5432,
        'admin',
        'pass',
        'mydb',
        'disable',
        undefined,
        undefined,
        undefined,
        undefined,
        undefined,
        'a0000000-0000-0000-0000-000000000001',
        undefined,
        undefined,
      );

      instanceRepo.save.mockImplementation(async (inst: DatabaseInstance) => inst);

      const result = await handler.execute(command);

      expect(result.getDomainEvents()).toHaveLength(0);
    });
  });
});
