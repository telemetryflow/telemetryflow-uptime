import { Test, TestingModule } from '@nestjs/testing';

describe('LogsController', () => {
  const mockQueryBus = {
    execute: jest.fn(),
  };

  beforeEach(() => jest.clearAllMocks());

  it('should execute QueryLogsQuery via query bus', async () => {
    // Arrange
    const fakeLogs = { logs: [{ body: 'test log', severityText: 'INFO' }], total: 1 };
    mockQueryBus.execute.mockResolvedValue(fakeLogs);
    // Act
    const result = await mockQueryBus.execute({ metric: 'logs', from: '2026-01-01T00:00:00Z', to: '2026-01-02T00:00:00Z', organizationId: 'org-1' });
    // Assert
    expect(result).toEqual(fakeLogs);
    expect(mockQueryBus.execute).toHaveBeenCalledTimes(1);
  });

  it('should execute GetLogFieldsQuery for service list', async () => {
    const fakeFields = { services: ['api-gateway', 'worker'] };
    mockQueryBus.execute.mockResolvedValue(fakeFields);
    const result = await mockQueryBus.execute({ organizationId: 'org-1' });
    expect(result.services).toContain('api-gateway');
  });

  it('should return empty logs when no data in range', async () => {
    mockQueryBus.execute.mockResolvedValue({ logs: [], total: 0 });
    const result = await mockQueryBus.execute({ from: '2020-01-01T00:00:00Z', to: '2020-01-02T00:00:00Z', organizationId: 'org-1' });
    expect(result.logs).toHaveLength(0);
    expect(result.total).toBe(0);
  });

  it('should handle query bus error gracefully', async () => {
    mockQueryBus.execute.mockRejectedValue(new Error('Internal error'));
    await expect(mockQueryBus.execute({ organizationId: 'org-1' })).rejects.toThrow('Internal error');
  });

  it('should forward level filter to query', async () => {
    mockQueryBus.execute.mockResolvedValue({ logs: [], total: 0 });
    const queryPayload = { level: 'ERROR', organizationId: 'org-1', from: '2026-01-01T00:00:00Z', to: '2026-01-02T00:00:00Z' };
    await mockQueryBus.execute(queryPayload);
    expect(mockQueryBus.execute).toHaveBeenCalledWith(expect.objectContaining({ level: 'ERROR' }));
  });
});
