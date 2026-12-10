import { DEVICE_TYPES } from '../DeviceType';

describe('DEVICE_TYPES', () => {
  it('includes expected device types', () => {
    expect(DEVICE_TYPES).toEqual(
      expect.arrayContaining([
        'router', 'switch', 'firewall', 'access-point', 'load-balancer',
        'wlc', 'ids-ips', 'vpn-gateway', 'proxy', 'network-tap', 'ot-gateway', 'other',
      ]),
    );
  });

  it('has exactly 12 types', () => {
    expect(DEVICE_TYPES).toHaveLength(12);
  });

  it('contains no duplicate entries', () => {
    expect(new Set(DEVICE_TYPES).size).toBe(DEVICE_TYPES.length);
  });
});
