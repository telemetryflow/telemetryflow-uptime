import { BadRequestException } from '@nestjs/common';
import { RegisterInstanceHandler } from '../application/handlers/RegisterInstance.handler';
import { RegisterInstanceCommand } from '../application/commands/RegisterInstance.command';
import { CacheInstance } from '../domain/aggregates/CacheInstance';

const ORG_ID = 'aaaaaaaa-0000-0000-0000-000000000001';

const baseConfig = { host: 'redis.local', port: 6379 };

describe('RegisterInstanceHandler (cache-redis)', () => {
  let handler: RegisterInstanceHandler;
  let mockRepo: jest.Mocked<any>;
  let mockEventBus: jest.Mocked<any>;

  beforeEach(() => {
    mockRepo = { findByName: jest.fn(), save: jest.fn() };
    mockEventBus = { publish: jest.fn() };
    handler = new RegisterInstanceHandler(mockRepo, mockEventBus);
  });

  it('saves and returns a new instance', async () => {
    mockRepo.findByName.mockResolvedValue(null);
    mockRepo.save.mockImplementation((i: CacheInstance) => Promise.resolve(i));

    const cmd = new RegisterInstanceCommand('redis-primary', baseConfig, ORG_ID, undefined, undefined, {});
    const result = await handler.execute(cmd);

    expect(result.name).toBe('redis-primary');
    expect(result.organizationId).toBe(ORG_ID);
    expect(mockRepo.save).toHaveBeenCalledTimes(1);
  });

  it('throws BadRequestException on duplicate name', async () => {
    const existing = CacheInstance.register({ name: 'redis-primary', connectionConfig: baseConfig, organizationId: ORG_ID });
    mockRepo.findByName.mockResolvedValue(existing);

    const cmd = new RegisterInstanceCommand('redis-primary', baseConfig, ORG_ID);
    await expect(handler.execute(cmd)).rejects.toThrow(BadRequestException);
    expect(mockRepo.save).not.toHaveBeenCalled();
  });

  it('publishes domain events after save', async () => {
    mockRepo.findByName.mockResolvedValue(null);
    mockRepo.save.mockImplementation((i: CacheInstance) => Promise.resolve(i));

    const cmd = new RegisterInstanceCommand('redis-primary', baseConfig, ORG_ID);
    await handler.execute(cmd);

    expect(mockEventBus.publish).toHaveBeenCalledTimes(1);
  });
});
