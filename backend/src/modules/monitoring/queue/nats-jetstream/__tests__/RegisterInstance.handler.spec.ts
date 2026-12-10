import { RegisterInstanceHandler } from '../application/handlers/RegisterInstance.handler';
import { RegisterInstanceCommand } from '../application/commands/RegisterInstance.command';

const ORG_ID = 'bbbbbbbb-0000-0000-0000-000000000001';
const BASE_CONFIG = { host: 'nats-js-1.local', port: 4222, domain: 'telemetryflow' };

describe('RegisterInstanceHandler (JetStream)', () => {
  let handler: RegisterInstanceHandler;
  let mockRepo: jest.Mocked<any>;
  let mockEventBus: jest.Mocked<any>;

  beforeEach(() => {
    mockRepo = { findByName: jest.fn(), save: jest.fn() };
    mockEventBus = { publish: jest.fn() };
    handler = new RegisterInstanceHandler(mockRepo, mockEventBus);
  });

  it('registers and persists instance', async () => {
    mockRepo.findByName.mockResolvedValue(null);
    mockRepo.save.mockImplementation(async (inst: any) => inst);

    const result = await handler.execute(
      new RegisterInstanceCommand('tfo-js', BASE_CONFIG, ORG_ID, undefined, undefined, undefined),
    );

    expect(result.name).toBe('tfo-js');
    expect(result.type).toBe('nats-jetstream');
    expect(mockRepo.save).toHaveBeenCalledTimes(1);
  });

  it('throws when name is duplicate', async () => {
    mockRepo.findByName.mockResolvedValue({ name: 'tfo-js' });

    await expect(
      handler.execute(
        new RegisterInstanceCommand('tfo-js', BASE_CONFIG, ORG_ID, undefined, undefined, undefined),
      ),
    ).rejects.toThrow("A NATS JetStream instance with name 'tfo-js' already exists");
  });

  it('publishes events after save', async () => {
    mockRepo.findByName.mockResolvedValue(null);
    mockRepo.save.mockImplementation(async (inst: any) => inst);

    await handler.execute(
      new RegisterInstanceCommand('tfo-js', BASE_CONFIG, ORG_ID, undefined, undefined, undefined),
    );

    expect(mockEventBus.publish).toHaveBeenCalled();
  });
});
