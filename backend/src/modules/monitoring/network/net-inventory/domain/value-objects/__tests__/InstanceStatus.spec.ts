import { InstanceStatusEnum } from '../InstanceStatus';

describe('InstanceStatusEnum', () => {
  it('exports ONLINE as "online"', () => {
    expect(InstanceStatusEnum.ONLINE).toBe('online');
  });

  it('exports OFFLINE as "offline"', () => {
    expect(InstanceStatusEnum.OFFLINE).toBe('offline');
  });

  it('exports DEGRADED as "degraded"', () => {
    expect(InstanceStatusEnum.DEGRADED).toBe('degraded');
  });

  it('exports MAINTENANCE as "maintenance"', () => {
    expect(InstanceStatusEnum.MAINTENANCE).toBe('maintenance');
  });

  it('exports UNKNOWN as "unknown"', () => {
    expect(InstanceStatusEnum.UNKNOWN).toBe('unknown');
  });

  it('covers all 5 expected statuses', () => {
    const values = Object.values(InstanceStatusEnum);
    expect(values).toHaveLength(5);
    expect(values).toEqual(
      expect.arrayContaining(['online', 'offline', 'degraded', 'maintenance', 'unknown']),
    );
  });
});
