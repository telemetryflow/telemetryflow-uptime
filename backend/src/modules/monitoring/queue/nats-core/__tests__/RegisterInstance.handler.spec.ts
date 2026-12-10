import { RegisterInstanceHandler } from '../application/handlers/RegisterInstance.handler';
import { RegisterInstanceCommand } from '../application/commands/RegisterInstance.command';

const ORG_ID = 'aaaaaaaa-0000-0000-0000-000000000001';
const BASE_CONFIG = { host: 'nats-1.local', port: 4222, monitorPort: 8222 };

describe('RegisterInstanceHandler', () => {
  let handler: RegisterInstanceHandler;
  let mockRepo: jest.Mocked<any>;
  let mockEventBus: jest.Mocked<any>;

  beforeEach(() => {
    mockRepo = {
      findByName: jest.fn(),
      save: jest.fn(),
    };
    mockEventBus = { publish: jest.fn() };
    handler = new RegisterInstanceHandler(mockRepo, mockEventBus);
  });

  it('registers instance and persists it', async () => {
    mockRepo.findByName.mockResolvedValue(null);
    mockRepo.save.mockImplementation(async (inst: any) => inst);

    const cmd = new RegisterInstanceCommand(
      'tfo-nats',
      BASE_CONFIG,
      ORG_ID,
      undefined,
      undefined,
      undefined,
    );

    const result = await handler.execute(cmd);

    expect(result.name).toBe('tfo-nats');
    expect(result.organizationId).toBe(ORG_ID);
    expect(mockRepo.save).toHaveBeenCalledTimes(1);
  });

  it('throws BadRequestException when name already exists', async () => {
    const existing = { name: 'tfo-nats' };
    mockRepo.findByName.mockResolvedValue(existing);

    const cmd = new RegisterInstanceCommand(
      'tfo-nats',
      BASE_CONFIG,
      ORG_ID,
      undefined,
      undefined,
      undefined,
    );

    await expect(handler.execute(cmd)).rejects.toThrow(
      "A NATS Core instance with name 'tfo-nats' already exists",
    );
    expect(mockRepo.save).not.toHaveBeenCalled();
  });

  it('publishes domain events after save', async () => {
    mockRepo.findByName.mockResolvedValue(null);
    mockRepo.save.mockImplementation(async (inst: any) => inst);

    const cmd = new RegisterInstanceCommand(
      'tfo-nats',
      BASE_CONFIG,
      ORG_ID,
      undefined,
      undefined,
      undefined,
    );

    await handler.execute(cmd);
    expect(mockEventBus.publish).toHaveBeenCalled();
  });
});
