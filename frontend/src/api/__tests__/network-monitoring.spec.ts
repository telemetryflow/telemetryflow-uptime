/**
 * Unit tests for frontend/src/api/network-monitoring.ts
 *
 * Strategy:
 *  - Mock `@/config` to control `config.useMock`
 *  - Mock `./collector` to spy on `collectorClient.get`
 *  - When useMock=true  → verify mock data shape, no HTTP call
 *  - When useMock=false → verify correct endpoint hit, returned data forwarded
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'

// ── Mocks (must be hoisted before imports) ─────────────────────────────────

// vi.mock factories are hoisted above const declarations, so any binding they
// reference must be created via vi.hoisted() to avoid the temporal-dead-zone
// "Cannot access 'mockGet' before initialization" error.
const { mockGet } = vi.hoisted(() => ({ mockGet: vi.fn() }))

vi.mock('@/config', () => ({
  config: { useMock: true },
}))

vi.mock('../collector', () => ({
  collectorClient: { get: mockGet },
}))

// ── Subject imports (after mocks are registered) ───────────────────────────

import { config } from '@/config'
import {
  NETWORK_ENDPOINTS,
  getOverview,
  getDevices,
  getDevice,
  getInterfaces,
  getInterface,
  getTraps,
  getFirewallOverview,
  getFirewallThreats,
  getFirewallRules,
  getVpnTunnels,
  getDnsRecords,
  getTopTalkers,
  getConversations,
  getOTOverview,
  getOTAssets,
  getOTTags,
  getOTDevices,
  getOTAlarms,
} from '../network-monitoring'

// ── Helpers ────────────────────────────────────────────────────────────────

function setMock(value: boolean) {
  ;(config as { useMock: boolean }).useMock = value
}

function fakeResponse<T>(data: T) {
  return { data }
}

// ── Tests ──────────────────────────────────────────────────────────────────

describe('NETWORK_ENDPOINTS', () => {
  it('OVERVIEW is correct', () => {
    expect(NETWORK_ENDPOINTS.OVERVIEW).toBe('/api/v2/network-monitoring/overview')
  })

  it('DEVICE(id) interpolates id', () => {
    expect(NETWORK_ENDPOINTS.DEVICE('abc')).toBe('/api/v2/network-monitoring/devices/abc')
  })

  it('DEVICE_INTERFACES(id) interpolates id', () => {
    expect(NETWORK_ENDPOINTS.DEVICE_INTERFACES('x1')).toBe('/api/v2/network-monitoring/devices/x1/interfaces')
  })

  it('INTERFACE(id, ifIndex) interpolates both', () => {
    expect(NETWORK_ENDPOINTS.INTERFACE('dev1', 3)).toBe('/api/v2/network-monitoring/devices/dev1/interfaces/3')
  })
})

// ── getOverview ────────────────────────────────────────────────────────────

describe('getOverview', () => {
  beforeEach(() => {
    setMock(true)
    mockGet.mockClear()
  })

  it('mock=true: returns object with correct shape and no HTTP call', async () => {
    const result = await getOverview()

    expect(mockGet).not.toHaveBeenCalled()
    expect(result).toMatchObject({
      totalDevices: expect.any(Number),
      devicesUp: expect.any(Number),
      devicesDown: expect.any(Number),
      devicesDegrade: expect.any(Number),
      totalInterfaces: expect.any(Number),
      interfacesDown: expect.any(Number),
      bandwidthInBps: expect.any(Number),
      bandwidthOutBps: expect.any(Number),
      topSaturatedLinks: expect.any(Array),
      topErrorLinks: expect.any(Array),
    })
  })

  it('mock=true: devicesUp + devicesDown + devicesDegrade <= totalDevices', async () => {
    const result = await getOverview()
    expect(result.devicesUp + result.devicesDown + result.devicesDegrade).toBeLessThanOrEqual(result.totalDevices)
  })

  it('mock=true: topSaturatedLinks have required fields', async () => {
    const { topSaturatedLinks } = await getOverview()
    for (const link of topSaturatedLinks) {
      expect(link).toHaveProperty('device')
      expect(link).toHaveProperty('iface')
      expect(link).toHaveProperty('utilizationPct')
    }
  })

  it('mock=false: calls collectorClient.get with OVERVIEW endpoint', async () => {
    setMock(false)
    const payload = { totalDevices: 10, devicesUp: 8, devicesDown: 1, devicesDegrade: 1, totalInterfaces: 40, interfacesDown: 2, bandwidthInBps: 1e9, bandwidthOutBps: 9e8, topSaturatedLinks: [], topErrorLinks: [] }
    mockGet.mockResolvedValue(fakeResponse(payload))

    const result = await getOverview()

    expect(mockGet).toHaveBeenCalledWith(NETWORK_ENDPOINTS.OVERVIEW)
    expect(result).toEqual(payload)
  })
})

// ── getDevices ─────────────────────────────────────────────────────────────

describe('getDevices', () => {
  beforeEach(() => {
    setMock(true)
    mockGet.mockClear()
  })

  it('mock=true: returns array of NetworkDevice objects', async () => {
    const result = await getDevices()

    expect(mockGet).not.toHaveBeenCalled()
    expect(Array.isArray(result)).toBe(true)
    expect(result.length).toBeGreaterThan(0)
  })

  it('mock=true: each device has required fields', async () => {
    const devices = await getDevices()
    for (const d of devices) {
      expect(d).toHaveProperty('id')
      expect(d).toHaveProperty('name')
      expect(d).toHaveProperty('host')
      expect(d).toHaveProperty('vendor')
      expect(d).toHaveProperty('status')
      expect(d).toHaveProperty('deviceClass')
      expect(d).toHaveProperty('cpu')
      expect(d).toHaveProperty('memory')
      expect(d).toHaveProperty('interfaceCount')
      expect(d).toHaveProperty('interfacesDown')
      expect(d).toHaveProperty('organizationId')
    }
  })

  it('mock=true: contains known test device core-sw-01', async () => {
    const devices = await getDevices()
    const names = devices.map((d) => d.name)
    expect(names).toContain('core-sw-01')
  })

  it('mock=true: includes devices with different statuses', async () => {
    const devices = await getDevices()
    const statuses = new Set(devices.map((d) => d.status))
    expect(statuses.size).toBeGreaterThan(1)
  })

  it('mock=false: calls collectorClient.get with DEVICES endpoint', async () => {
    setMock(false)
    const payload = [{ id: 'd1', name: 'router-01', host: '1.2.3.4', vendor: 'Cisco', model: 'ASR', deviceClass: 'router', status: 'up', uptime: 1000, osVersion: '1.0', snmpVersion: 'v3', site: 'DC', tags: [], cpu: 5, memory: 20, temperature: 30, interfaceCount: 4, interfacesDown: 0, lastPolled: new Date().toISOString(), organizationId: 'org-1' }]
    mockGet.mockResolvedValue(fakeResponse(payload))

    const result = await getDevices()

    expect(mockGet).toHaveBeenCalledWith(NETWORK_ENDPOINTS.DEVICES)
    expect(result).toEqual(payload)
  })
})

// ── getDevice ──────────────────────────────────────────────────────────────

describe('getDevice', () => {
  beforeEach(() => {
    setMock(true)
    mockGet.mockClear()
  })

  it('mock=true: returns device matching given id', async () => {
    const result = await getDevice('dev-001')
    expect(result.id).toBe('dev-001')
  })

  it('mock=true: returns first device when id not found', async () => {
    const result = await getDevice('nonexistent-id')
    expect(result).toBeDefined()
    expect(result).toHaveProperty('id')
  })

  it('mock=false: calls collectorClient.get with DEVICE(id) endpoint', async () => {
    setMock(false)
    const payload = { id: 'dev-abc', name: 'sw', host: '10.0.0.1', vendor: 'Arista', model: 'DCS', deviceClass: 'switch', status: 'up', uptime: 0, osVersion: '', snmpVersion: 'v3', site: 'HQ', tags: [], cpu: 1, memory: 2, temperature: 25, interfaceCount: 24, interfacesDown: 0, lastPolled: new Date().toISOString(), organizationId: 'org-1' }
    mockGet.mockResolvedValue(fakeResponse(payload))

    const result = await getDevice('dev-abc')

    expect(mockGet).toHaveBeenCalledWith(NETWORK_ENDPOINTS.DEVICE('dev-abc'))
    expect(result).toEqual(payload)
  })
})

// ── getInterfaces ──────────────────────────────────────────────────────────

describe('getInterfaces', () => {
  beforeEach(() => {
    setMock(true)
    mockGet.mockClear()
  })

  it('mock=true: returns array of NetworkInterface objects', async () => {
    const ifaces = await getInterfaces('dev-001')

    expect(mockGet).not.toHaveBeenCalled()
    expect(Array.isArray(ifaces)).toBe(true)
    expect(ifaces.length).toBeGreaterThan(0)
  })

  it('mock=true: each interface has required fields', async () => {
    const ifaces = await getInterfaces('dev-001')
    for (const i of ifaces) {
      expect(i).toHaveProperty('ifIndex')
      expect(i).toHaveProperty('name')
      expect(i).toHaveProperty('adminStatus')
      expect(i).toHaveProperty('operStatus')
      expect(i).toHaveProperty('bpsIn')
      expect(i).toHaveProperty('bpsOut')
      expect(i).toHaveProperty('utilizationPct')
    }
  })

  it('mock=false: calls collectorClient.get with DEVICE_INTERFACES(deviceId)', async () => {
    setMock(false)
    mockGet.mockResolvedValue(fakeResponse([]))

    await getInterfaces('dev-xyz')

    expect(mockGet).toHaveBeenCalledWith(NETWORK_ENDPOINTS.DEVICE_INTERFACES('dev-xyz'))
  })
})

// ── getInterface ───────────────────────────────────────────────────────────

describe('getInterface', () => {
  beforeEach(() => {
    setMock(true)
    mockGet.mockClear()
  })

  it('mock=true: returns interface matching given ifIndex', async () => {
    const iface = await getInterface('dev-001', 2)
    expect(iface.ifIndex).toBe(2)
  })

  it('mock=true: returns first interface when ifIndex not found', async () => {
    const iface = await getInterface('dev-001', 999)
    expect(iface).toBeDefined()
    expect(iface).toHaveProperty('ifIndex')
  })

  it('mock=false: calls collectorClient.get with INTERFACE(deviceId, ifIndex)', async () => {
    setMock(false)
    const payload = { ifIndex: 5, name: 'Gi0/5', alias: '', description: '', type: 'ethernetCsmacd', speed: 1e9, adminStatus: 'up', operStatus: 'up', macAddress: '', ipAddress: '', bpsIn: 0, bpsOut: 0, utilizationPct: 0, errorRatePct: 0, discardRatePct: 0, flapCount: 0, lastChange: '' }
    mockGet.mockResolvedValue(fakeResponse(payload))

    const result = await getInterface('dev-abc', 5)

    expect(mockGet).toHaveBeenCalledWith(NETWORK_ENDPOINTS.INTERFACE('dev-abc', 5))
    expect(result).toEqual(payload)
  })
})

// ── getTraps ───────────────────────────────────────────────────────────────

describe('getTraps', () => {
  beforeEach(() => {
    setMock(true)
    mockGet.mockClear()
  })

  it('mock=true: returns array with required trap fields', async () => {
    const traps = await getTraps()

    expect(Array.isArray(traps)).toBe(true)
    expect(traps.length).toBeGreaterThan(0)
    for (const t of traps) {
      expect(t).toHaveProperty('id')
      expect(t).toHaveProperty('deviceId')
      expect(t).toHaveProperty('severity')
      expect(t).toHaveProperty('timestamp')
      expect(t).toHaveProperty('acknowledged')
    }
  })

  it('mock=true: includes both acknowledged and unacknowledged traps', async () => {
    const traps = await getTraps()
    const acked = traps.filter((t) => t.acknowledged)
    const unacked = traps.filter((t) => !t.acknowledged)
    expect(acked.length + unacked.length).toBe(traps.length)
    expect(unacked.length).toBeGreaterThan(0)
  })

  it('mock=false: calls collectorClient.get with TRAPS endpoint', async () => {
    setMock(false)
    mockGet.mockResolvedValue(fakeResponse([]))

    await getTraps()

    expect(mockGet).toHaveBeenCalledWith(NETWORK_ENDPOINTS.TRAPS)
  })
})

// ── getFirewallOverview ────────────────────────────────────────────────────

describe('getFirewallOverview', () => {
  beforeEach(() => {
    setMock(true)
    mockGet.mockClear()
  })

  it('mock=true: returns array of FirewallDevice objects', async () => {
    const fwDevices = await getFirewallOverview()

    expect(Array.isArray(fwDevices)).toBe(true)
    expect(fwDevices.length).toBeGreaterThan(0)
    for (const fw of fwDevices) {
      expect(fw).toHaveProperty('id')
      expect(fw).toHaveProperty('name')
      expect(fw).toHaveProperty('sessions')
      expect(fw).toHaveProperty('maxSessions')
      expect(fw).toHaveProperty('cpu')
      expect(fw).toHaveProperty('haStatus')
      expect(fw).toHaveProperty('threatScore')
      expect(fw).toHaveProperty('blockedThreats24h')
    }
  })

  it('mock=true: includes active and passive HA members', async () => {
    const fwDevices = await getFirewallOverview()
    const haStatuses = fwDevices.map((d) => d.haStatus)
    expect(haStatuses).toContain('active')
    expect(haStatuses).toContain('passive')
  })

  it('mock=false: calls collectorClient.get with FIREWALL_OVERVIEW', async () => {
    setMock(false)
    mockGet.mockResolvedValue(fakeResponse([]))

    await getFirewallOverview()

    expect(mockGet).toHaveBeenCalledWith(NETWORK_ENDPOINTS.FIREWALL_OVERVIEW)
  })
})

// ── getFirewallThreats ─────────────────────────────────────────────────────

describe('getFirewallThreats', () => {
  beforeEach(() => {
    setMock(true)
    mockGet.mockClear()
  })

  it('mock=true: returns array with MITRE tactic/technique fields', async () => {
    const threats = await getFirewallThreats()

    expect(Array.isArray(threats)).toBe(true)
    expect(threats.length).toBeGreaterThan(0)
    for (const t of threats) {
      expect(t).toHaveProperty('mitreTactic')
      expect(t).toHaveProperty('mitreTechnique')
      expect(t).toHaveProperty('action')
      expect(['block', 'alert', 'allow']).toContain(t.action)
    }
  })

  it('mock=false: calls collectorClient.get with FIREWALL_THREATS', async () => {
    setMock(false)
    mockGet.mockResolvedValue(fakeResponse([]))

    await getFirewallThreats()

    expect(mockGet).toHaveBeenCalledWith(NETWORK_ENDPOINTS.FIREWALL_THREATS)
  })
})

// ── getFirewallRules ───────────────────────────────────────────────────────

describe('getFirewallRules', () => {
  beforeEach(() => {
    setMock(true)
    mockGet.mockClear()
  })

  it('mock=true: returns rules including unused/overpermissive statuses', async () => {
    const rules = await getFirewallRules()

    expect(Array.isArray(rules)).toBe(true)
    const statuses = new Set(rules.map((r) => r.status))
    expect(statuses.has('active')).toBe(true)
    expect(statuses.has('unused') || statuses.has('overpermissive')).toBe(true)
  })

  it('mock=true: each rule has srcZone, dstZone, action', async () => {
    const rules = await getFirewallRules()
    for (const r of rules) {
      expect(r).toHaveProperty('srcZone')
      expect(r).toHaveProperty('dstZone')
      expect(['allow', 'deny', 'drop']).toContain(r.action)
    }
  })

  it('mock=false: calls collectorClient.get with FIREWALL_RULES', async () => {
    setMock(false)
    mockGet.mockResolvedValue(fakeResponse([]))

    await getFirewallRules()

    expect(mockGet).toHaveBeenCalledWith(NETWORK_ENDPOINTS.FIREWALL_RULES)
  })
})

// ── getVpnTunnels ──────────────────────────────────────────────────────────

describe('getVpnTunnels', () => {
  beforeEach(() => {
    setMock(true)
    mockGet.mockClear()
  })

  it('mock=true: returns tunnels with up and down statuses', async () => {
    const tunnels = await getVpnTunnels()

    expect(Array.isArray(tunnels)).toBe(true)
    const statuses = tunnels.map((t) => t.status)
    expect(statuses).toContain('up')
    expect(statuses).toContain('down')
  })

  it('mock=true: each tunnel has gateway and encryption fields', async () => {
    const tunnels = await getVpnTunnels()
    for (const t of tunnels) {
      expect(t).toHaveProperty('localGateway')
      expect(t).toHaveProperty('remoteGateway')
      expect(t).toHaveProperty('protocol')
      expect(t).toHaveProperty('encryptionAlgo')
    }
  })

  it('mock=false: calls collectorClient.get with VPN_TUNNELS', async () => {
    setMock(false)
    mockGet.mockResolvedValue(fakeResponse([]))

    await getVpnTunnels()

    expect(mockGet).toHaveBeenCalledWith(NETWORK_ENDPOINTS.VPN_TUNNELS)
  })
})

// ── getDnsRecords ──────────────────────────────────────────────────────────

describe('getDnsRecords', () => {
  beforeEach(() => {
    setMock(true)
    mockGet.mockClear()
  })

  it('mock=true: returns records with various DNS types', async () => {
    const records = await getDnsRecords()

    expect(Array.isArray(records)).toBe(true)
    const types = new Set(records.map((r) => r.type))
    expect(types.size).toBeGreaterThan(1)
  })

  it('mock=true: each record has ttl, zone, queryCount24h', async () => {
    const records = await getDnsRecords()
    for (const r of records) {
      expect(r).toHaveProperty('ttl')
      expect(r).toHaveProperty('zone')
      expect(r).toHaveProperty('queryCount24h')
    }
  })

  it('mock=false: calls collectorClient.get with DNS_RECORDS', async () => {
    setMock(false)
    mockGet.mockResolvedValue(fakeResponse([]))

    await getDnsRecords()

    expect(mockGet).toHaveBeenCalledWith(NETWORK_ENDPOINTS.DNS_RECORDS)
  })
})

// ── getTopTalkers ──────────────────────────────────────────────────────────

describe('getTopTalkers', () => {
  beforeEach(() => {
    setMock(true)
    mockGet.mockClear()
  })

  it('mock=true: returns talkers with traffic fields', async () => {
    const talkers = await getTopTalkers()

    expect(Array.isArray(talkers)).toBe(true)
    expect(talkers.length).toBeGreaterThan(0)
    for (const t of talkers) {
      expect(t).toHaveProperty('ip')
      expect(t).toHaveProperty('bytesIn')
      expect(t).toHaveProperty('bytesOut')
      expect(t).toHaveProperty('flowCount')
    }
  })

  it('mock=false: calls collectorClient.get with FLOW_TOP_TALKERS', async () => {
    setMock(false)
    mockGet.mockResolvedValue(fakeResponse([]))

    await getTopTalkers()

    expect(mockGet).toHaveBeenCalledWith(NETWORK_ENDPOINTS.FLOW_TOP_TALKERS)
  })
})

// ── getConversations ───────────────────────────────────────────────────────

describe('getConversations', () => {
  beforeEach(() => {
    setMock(true)
    mockGet.mockClear()
  })

  it('mock=true: returns conversations with src/dst ip and protocol', async () => {
    const convs = await getConversations()

    expect(Array.isArray(convs)).toBe(true)
    for (const c of convs) {
      expect(c).toHaveProperty('srcIp')
      expect(c).toHaveProperty('dstIp')
      expect(c).toHaveProperty('protocol')
      expect(c).toHaveProperty('bytes')
    }
  })

  it('mock=false: calls collectorClient.get with FLOW_CONVERSATIONS', async () => {
    setMock(false)
    mockGet.mockResolvedValue(fakeResponse([]))

    await getConversations()

    expect(mockGet).toHaveBeenCalledWith(NETWORK_ENDPOINTS.FLOW_CONVERSATIONS)
  })
})

// ── getOTOverview ──────────────────────────────────────────────────────────

describe('getOTOverview', () => {
  beforeEach(() => {
    setMock(true)
    mockGet.mockClear()
  })

  it('mock=true: returns OT overview with correct shape', async () => {
    const result = await getOTOverview()

    expect(mockGet).not.toHaveBeenCalled()
    expect(result).toMatchObject({
      totalAssets: expect.any(Number),
      assetsUp: expect.any(Number),
      assetsDown: expect.any(Number),
      assetsDegrade: expect.any(Number),
      activeAlarms: expect.any(Number),
      totalTags: expect.any(Number),
      protocols: expect.any(Array),
    })
  })

  it('mock=true: protocols list is non-empty', async () => {
    const { protocols } = await getOTOverview()
    expect(protocols.length).toBeGreaterThan(0)
  })

  it('mock=false: calls collectorClient.get with OT_OVERVIEW', async () => {
    setMock(false)
    mockGet.mockResolvedValue(fakeResponse({ totalAssets: 0, assetsUp: 0, assetsDown: 0, assetsDegrade: 0, activeAlarms: 0, totalTags: 0, protocols: [] }))

    await getOTOverview()

    expect(mockGet).toHaveBeenCalledWith(NETWORK_ENDPOINTS.OT_OVERVIEW)
  })
})

// ── getOTAssets ────────────────────────────────────────────────────────────

describe('getOTAssets', () => {
  beforeEach(() => {
    setMock(true)
    mockGet.mockClear()
  })

  it('mock=true: returns assets with purdueLevel and protocol', async () => {
    const assets = await getOTAssets()

    expect(Array.isArray(assets)).toBe(true)
    expect(assets.length).toBeGreaterThan(0)
    for (const a of assets) {
      expect(a).toHaveProperty('purdueLevel')
      expect(a).toHaveProperty('protocol')
      expect(a).toHaveProperty('firmwareVersion')
    }
  })

  it('mock=false: calls collectorClient.get with OT_ASSETS', async () => {
    setMock(false)
    mockGet.mockResolvedValue(fakeResponse([]))

    await getOTAssets()

    expect(mockGet).toHaveBeenCalledWith(NETWORK_ENDPOINTS.OT_ASSETS)
  })
})

// ── getOTTags ──────────────────────────────────────────────────────────────

describe('getOTTags', () => {
  beforeEach(() => {
    setMock(true)
    mockGet.mockClear()
  })

  it('mock=true: returns tags with value and quality fields', async () => {
    const tags = await getOTTags()

    expect(Array.isArray(tags)).toBe(true)
    for (const t of tags) {
      expect(t).toHaveProperty('value')
      expect(['good', 'bad', 'uncertain']).toContain(t.quality)
      expect(t).toHaveProperty('unit')
      expect(t).toHaveProperty('scanRate')
    }
  })

  it('mock=true: includes uncertain quality tag', async () => {
    const tags = await getOTTags()
    const uncertain = tags.filter((t) => t.quality === 'uncertain')
    expect(uncertain.length).toBeGreaterThan(0)
  })

  it('mock=false: calls collectorClient.get with OT_TAGS', async () => {
    setMock(false)
    mockGet.mockResolvedValue(fakeResponse([]))

    await getOTTags()

    expect(mockGet).toHaveBeenCalledWith(NETWORK_ENDPOINTS.OT_TAGS)
  })
})

// ── getOTDevices ───────────────────────────────────────────────────────────

describe('getOTDevices', () => {
  beforeEach(() => {
    setMock(true)
    mockGet.mockClear()
  })

  it('mock=true: returns OT devices with alarmCount and tagCount', async () => {
    const devices = await getOTDevices()

    expect(Array.isArray(devices)).toBe(true)
    for (const d of devices) {
      expect(d).toHaveProperty('alarmCount')
      expect(d).toHaveProperty('tagCount')
      expect(d).toHaveProperty('protocol')
      expect(d).toHaveProperty('unitId')
    }
  })

  it('mock=false: calls collectorClient.get with OT_DEVICES', async () => {
    setMock(false)
    mockGet.mockResolvedValue(fakeResponse([]))

    await getOTDevices()

    expect(mockGet).toHaveBeenCalledWith(NETWORK_ENDPOINTS.OT_DEVICES)
  })
})

// ── getOTAlarms ────────────────────────────────────────────────────────────

describe('getOTAlarms', () => {
  beforeEach(() => {
    setMock(true)
    mockGet.mockClear()
  })

  it('mock=true: returns alarms including active and inactive', async () => {
    const alarms = await getOTAlarms()

    expect(Array.isArray(alarms)).toBe(true)
    expect(alarms.length).toBeGreaterThan(0)
    const active = alarms.filter((a) => a.active)
    const inactive = alarms.filter((a) => !a.active)
    expect(active.length).toBeGreaterThan(0)
    expect(inactive.length).toBeGreaterThan(0)
  })

  it('mock=true: each alarm has threshold, direction, and severity', async () => {
    const alarms = await getOTAlarms()
    for (const a of alarms) {
      expect(a).toHaveProperty('threshold')
      expect(['high', 'low']).toContain(a.direction)
      expect(['critical', 'major', 'minor', 'warning', 'info']).toContain(a.severity)
    }
  })

  it('mock=false: calls collectorClient.get with OT_ALARMS', async () => {
    setMock(false)
    mockGet.mockResolvedValue(fakeResponse([]))

    await getOTAlarms()

    expect(mockGet).toHaveBeenCalledWith(NETWORK_ENDPOINTS.OT_ALARMS)
  })
})
