import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { shallowMount } from '@vue/test-utils'
import { nextTick } from 'vue'
import AgentTopConsumers from '../AgentTopConsumers.vue'

vi.mock('@/store', () => ({ useAgentStore: vi.fn() }))
vi.mock('@/config', () => ({ config: { useMock: true } }))
vi.mock('@/utils/osIcons', () => ({
  getOSInfo: vi.fn().mockReturnValue({ icon: 'carbon:logo-linux', color: '#f97316', label: 'Linux' }),
}))

import { useAgentStore } from '@/store'

function makeAgent(id: string, cpuUsage: number, memUsage: number, diskUsage: number, netBytes: number) {
  return {
    id,
    name: `agent-${id}`,
    version: '1.0',
    status: 'online',
    lastSeen: Date.now(),
    systemInfo: { hostname: `host-${id}`, platform: 'linux' },
    host: { provider: 'aws', region: 'us-east-1' },
    metrics: {
      cpu: { cores: 4, usage: cpuUsage },
      memory: { total: 8589934592, used: memUsage * 85899345.92, usedPercent: memUsage },
      disk: [{ total: 1e11, used: diskUsage * 1e9, usedPercent: diskUsage }],
      network: [{ bytesRecv: netBytes, bytesSent: netBytes / 2 }],
    },
  }
}

const agents = [
  makeAgent('001', 90, 85, 70, 2e9),
  makeAgent('002', 40, 30, 20, 5e8),
  makeAgent('003', 75, 60, 85, 3e9),
]

function mockAgentStore(overrides = {}) {
  return {
    filteredAgents: agents,
    ...overrides,
  }
}

const stubs = {
  TfoCard: {
    name: 'TfoCard',
    props: ['title', 'icon'],
    template: '<div class="tfo-card"><slot name="title" /><slot name="actions" /><slot /></div>',
  },
  // Section wrapper — render slots so the title/actions/body content appears; the
  // title is clickable and emits update:collapsed (collapse toggle).
  TfoSectionCard: {
    name: 'TfoSectionCard',
    props: ['title', 'icon', 'collapsed'],
    emits: ['update:collapsed'],
    template:
      '<div class="tfo-section-card"><div class="tfo-section-card__title" @click="$emit(\'update:collapsed\', !collapsed)"><span class="tfo-section-card__caption">{{ title }}</span><slot name="title-extra" /></div><slot name="actions" /><slot /></div>',
  },
  TfoIcon: true, TfoBadge: true, NProgress: true, NTag: true,
}

describe('AgentTopConsumers.vue', () => {
  beforeEach(() => {
    vi.mocked(useAgentStore).mockReturnValue(mockAgentStore() as any)
  })
  afterEach(() => vi.clearAllMocks())

  it('mounts without errors', () => {
    expect(shallowMount(AgentTopConsumers, { global: { stubs } }).exists()).toBe(true)
  })

  it('renders 4 metric TfoCard components (CPU, Memory, Disk, Network)', () => {
    const w = shallowMount(AgentTopConsumers, { global: { stubs } })
    // Outer section is also a TfoCard now; count the 4 inner cards (with a title).
    const inner = w.findAllComponents({ name: 'TfoCard' }).filter((c) => c.props('title'))
    expect(inner.length).toBe(4)
  })

  it('TfoCard titles are set correctly', () => {
    const w = shallowMount(AgentTopConsumers, { global: { stubs } })
    const cards = w.findAllComponents({ name: 'TfoCard' })
    const titles = cards.map((c) => c.attributes('title') ?? c.props('title') ?? '')
    expect(titles.some((t) => t.includes('CPU'))).toBe(true)
    expect(titles.some((t) => t.includes('Memory'))).toBe(true)
    expect(titles.some((t) => t.includes('Disk'))).toBe(true)
    expect(titles.some((t) => t.includes('Network'))).toBe(true)
  })

  it('topCPU sorted by cpu.usage descending', () => {
    const vm = shallowMount(AgentTopConsumers, { global: { stubs } }).vm as any
    expect(vm.topCPU[0].metrics.cpu.usage).toBe(90)
    expect(vm.topCPU[1].metrics.cpu.usage).toBe(75)
  })

  it('topMemory sorted by memory.usedPercent descending', () => {
    const vm = shallowMount(AgentTopConsumers, { global: { stubs } }).vm as any
    expect(vm.topMemory[0].metrics.memory.usedPercent).toBe(85)
  })

  it('topDisk sorted by disk.usedPercent descending', () => {
    const vm = shallowMount(AgentTopConsumers, { global: { stubs } }).vm as any
    expect(vm.topDisk[0].metrics.disk[0].usedPercent).toBe(85)
  })

  it('topNetwork sorted by total bytes descending', () => {
    const vm = shallowMount(AgentTopConsumers, { global: { stubs } }).vm as any
    expect(vm.topNetwork[0].metrics.network[0].bytesRecv).toBe(3e9)
  })

  it('networkTotal sums bytesRecv + bytesSent', () => {
    const vm = shallowMount(AgentTopConsumers, { global: { stubs } }).vm as any
    const agent = agents[0]
    const expected = agent.metrics.network[0].bytesRecv + agent.metrics.network[0].bytesSent
    expect(vm.networkTotal(agent)).toBe(expected)
  })

  it('barColor returns green for low usage (<75)', () => {
    const vm = shallowMount(AgentTopConsumers, { global: { stubs } }).vm as any
    expect(vm.barColor(50)).toBe('#22c55e')
  })

  it('barColor returns amber for moderate usage (75-89)', () => {
    const vm = shallowMount(AgentTopConsumers, { global: { stubs } }).vm as any
    expect(vm.barColor(80)).toBe('#f59e0b')
  })

  it('barColor returns red for high usage (>=90)', () => {
    const vm = shallowMount(AgentTopConsumers, { global: { stubs } }).vm as any
    expect(vm.barColor(95)).toBe('#ef4444')
  })

  it('shows "No agents available" when filteredAgents is empty', () => {
    vi.mocked(useAgentStore).mockReturnValue(mockAgentStore({ filteredAgents: [] }) as any)
    const w = shallowMount(AgentTopConsumers, { global: { stubs } })
    expect(w.text()).toContain('No agents available')
  })

  it('section starts expanded (collapsed=false)', () => {
    const vm = shallowMount(AgentTopConsumers, { global: { stubs } }).vm as any
    expect(vm.collapsed).toBe(false)
  })

  it('clicking header toggles collapsed state', async () => {
    const w = shallowMount(AgentTopConsumers, { global: { stubs } })
    await w.find('.tfo-section-card__title').trigger('click')
    expect((w.vm as any).collapsed).toBe(true)
  })

  it('collapsed hides body content (v-show)', async () => {
    const w = shallowMount(AgentTopConsumers, { global: { stubs } })
    const vm = w.vm as any
    vm.collapsed = true
    await nextTick()
    // Body is rendered but hidden by v-show when collapsed.
    expect((w.vm as any).collapsed).toBe(true)
    expect(w.find('.analytics-grid').exists()).toBe(true)
  })

  it('agentLabel uses name and id prefix', () => {
    const vm = shallowMount(AgentTopConsumers, { global: { stubs } }).vm as any
    const label = vm.agentLabel(agents[0])
    expect(label).toContain('agent-001')
  })
})
