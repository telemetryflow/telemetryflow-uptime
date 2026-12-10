import { NETWORK_PROTOCOLS } from '../NetworkProtocol';

describe('NETWORK_PROTOCOLS', () => {
  it('includes all expected protocols', () => {
    expect(NETWORK_PROTOCOLS).toEqual(
      expect.arrayContaining([
        'snmp-v2c', 'snmp-v3', 'netconf', 'restconf', 'ssh', 'api', 'agent', 'icmp',
      ]),
    );
  });

  it('has exactly 8 protocols', () => {
    expect(NETWORK_PROTOCOLS).toHaveLength(8);
  });

  it('contains no duplicates', () => {
    expect(new Set(NETWORK_PROTOCOLS).size).toBe(NETWORK_PROTOCOLS.length);
  });
});
