import { BadRequestException } from '@nestjs/common';
import { RegisterInstanceHandler } from '../application/handlers/RegisterInstance.handler';
import { RegisterInstanceCommand } from '../application/commands/RegisterInstance.command';
import { QueueInstance } from '../domain/aggregates/QueueInstance';

const ORG_ID = 'dddddddd-0000-0000-0000-000000000001';
const baseConfig = { host: 'kafka.local', port: 9092 };

describe('RegisterInstanceHandler (queueing-kafka)', () => {
  let handler: RegisterInstanceHandler;
  let mockRepo: jest.Mocked<any>;
  let mockEventBus: jest.Mocked<any>;

  beforeEach(() => {
    mockRepo = { findByName: jest.fn(), save: jest.fn() };
    mockEventBus = { publish: jest.fn() };
    handler = new RegisterInstanceHandler(mockRepo, mockEventBus);
  });

  it('saves and returns new instance', async () => {
    mockRepo.findByName.mockResolvedValue(null);
    mockRepo.save.mockImplementation((i: QueueInstance) => Promise.resolve(i));

    const cmd = new RegisterInstanceCommand('kafka-primary', baseConfig, ORG_ID);
    const result = await handler.execute(cmd);
    expect(result.name).toBe('kafka-primary');
    expect(result.type).toBe('kafka');
    expect(mockRepo.save).toHaveBeenCalledTimes(1);
  });

  it('throws BadRequestException when name already exists', async () => {
    const existing = QueueInstance.register({ name: 'kafka-primary', connectionConfig: baseConfig, organizationId: ORG_ID });
    mockRepo.findByName.mockResolvedValue(existing);

    const cmd = new RegisterInstanceCommand('kafka-primary', baseConfig, ORG_ID);
    await expect(handler.execute(cmd)).rejects.toThrow(BadRequestException);
    expect(mockRepo.save).not.toHaveBeenCalled();
  });

  it('publishes domain events after save', async () => {
    mockRepo.findByName.mockResolvedValue(null);
    mockRepo.save.mockImplementation((i: QueueInstance) => Promise.resolve(i));

    const cmd = new RegisterInstanceCommand('kafka-primary', baseConfig, ORG_ID);
    await handler.execute(cmd);
    expect(mockEventBus.publish).toHaveBeenCalledTimes(1);
  });
});
