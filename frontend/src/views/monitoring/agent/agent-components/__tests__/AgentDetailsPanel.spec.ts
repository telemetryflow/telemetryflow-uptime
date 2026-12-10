import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createTestingPinia } from '@pinia/testing'
import AgentDetailsPanel from '../AgentDetailsPanel.vue'
import TfoDetailPanel from '@/platform/components/overlays/TfoDetailPanel.vue'
import TfoStatCard from '@/platform/components/cards/TfoStatCard.vue'
import { useLayoutStore } from '@/platform/stores/layout'

vi.mock('@/api', () => ({
  agentsApi: { getAgentHealth: vi.fn().mockResolvedValue({ checks: [] }) },
}))
vi.mock('@/config', () => ({ config: { useMock: true, limitDataMax: 100 } }))
vi.mock('@/utils/format', () => ({
  formatBytes: vi.fn().mockReturnValue('8 GB'),
  formatTime: vi.fn().mockReturnValue('just now'),
}))

const sampleAgent = {
  id: 'agent-001-uuid-full',
  name: 'agent-01',
  version: '1.2.3',
  status: 'online',
  lastSeen: Date.now(),
  systemInfo: { hostname: 'web-server-01', platform: 'linux', os: 'Ubuntu 22.04' },
  host: { provider: 'aws', region: 'us-east-1' },
  metrics: {
    cpu: { cores: 4, usage: 42.1 },
    memory: { total: 8589934592, used: 4294967296, usedPercent: 50.0 },
    disk: [{ total: 107374182400, used: 53687091200, usedPercent: 50.0 }],
    network: [{ bytesRecv: 1e8, bytesSent: 5e7 }],
  },
}

// Keep the shared shell (TfoDetailPanel), stat cards and key-value tables REAL
// so we can assert the new .detail-panel structure + data. Stub only the heavy
// async body sections and the icon so the render stays synchronous + light.
const stubs = {
  TfoIcon: true,
  TfoChartPanel: true,
  AgentDetailsInfo: true,
  AgentDetailsCharts: true,
  AgentDetailsEvents: true,
  AgentDetailsRawJson: true,
}

function mountPanel(props: { show: boolean; agent: typeof sampleAgent | null }) {
  const pinia = createTestingPinia({ createSpy: vi.fn, stubActions: false })
  const wrapper = mount(AgentDetailsPanel, {
    props,
    global: { plugins: [pinia], stubs },
  })
  return { wrapper, pinia }
}

afterEach(() => {
  vi.clearAllMocks()
  document.body.innerHTML = ''
})

describe('AgentDetailsPanel.vue', () => {
  it('mounts without errors when show=false', () => {
    const { wrapper } = mountPanel({ show: false, agent: null })
    expect(wrapper.exists()).toBe(true)
  })

  it('mounts without errors when show=true with agent', () => {
    const { wrapper } = mountPanel({ show: true, agent: sampleAgent })
    expect(wrapper.exists()).toBe(true)
  })

  it('renders the shared TfoDetailPanel shell when show=true', () => {
    const { wrapper } = mountPanel({ show: true, agent: sampleAgent })
    expect(wrapper.findComponent(TfoDetailPanel).exists()).toBe(true)
  })

  it('passes the "Agent Detail" title to TfoDetailPanel', () => {
    const { wrapper } = mountPanel({ show: true, agent: sampleAgent })
    expect(wrapper.findComponent(TfoDetailPanel).props('title')).toBe('Agent Detail')
  })

  it('does not render TfoDetailPanel when show=false', () => {
    const { wrapper } = mountPanel({ show: false, agent: sampleAgent })
    expect(wrapper.findComponent(TfoDetailPanel).exists()).toBe(false)
  })

  it('renders the .detail-panel shell with is-open + head/stats/body/foot sections', () => {
    mountPanel({ show: true, agent: sampleAgent })
    const panel = document.querySelector('.detail-panel')
    expect(panel).not.toBeNull()
    expect(panel!.classList.contains('is-open')).toBe(true)
    expect(document.querySelector('.detail-panel__head')).not.toBeNull()
    expect(document.querySelector('.detail-panel__stats')).not.toBeNull()
    expect(document.querySelector('.detail-panel__body')).not.toBeNull()
    expect(document.querySelector('.detail-panel__foot')).not.toBeNull()
  })

  it('drives the layout store open state from the show prop', () => {
    const { pinia } = mountPanel({ show: true, agent: sampleAgent })
    expect(useLayoutStore(pinia).detailPanelOpen).toBe(true)
  })

  it('emits update:show(false) when the layout store panel closes', async () => {
    const { wrapper, pinia } = mountPanel({ show: true, agent: sampleAgent })
    useLayoutStore(pinia).toggleDetailPanel(false)
    await nextTick()
    expect(wrapper.emitted('update:show')).toBeTruthy()
    expect(wrapper.emitted('update:show')![0]).toEqual([false])
  })

  it('does not render body sections when agent is null', () => {
    const { wrapper } = mountPanel({ show: true, agent: null })
    expect(wrapper.findComponent({ name: 'AgentDetailsInfo' }).exists()).toBe(false)
  })

  it('renders 4 small TfoStatCard KPIs (status, cpu, memory, version)', () => {
    const { wrapper } = mountPanel({ show: true, agent: sampleAgent })
    const cards = wrapper.findAllComponents(TfoStatCard)
    expect(cards.length).toBe(4)
    expect(cards.every((c) => c.props('size') === 'small')).toBe(true)
  })

  it('renders the agent version KPI value', () => {
    const { wrapper } = mountPanel({ show: true, agent: sampleAgent })
    const values = wrapper.findAllComponents(TfoStatCard).map((c) => String(c.props('value')))
    expect(values).toContain('v1.2.3')
  })

  it('renders the Labels table with agent metadata (version + platform)', () => {
    // Body content is teleported to document.body by TfoDetailPanel.
    mountPanel({ show: true, agent: sampleAgent })
    const body = document.querySelector('.detail-panel__body')
    expect(body).not.toBeNull()
    const text = body!.textContent || ''
    expect(text).toContain('Labels')
    expect(text).toContain('1.2.3')
    expect(text).toContain('linux')
  })

  it('emits view-logs when the View Agent Logs action is clicked', async () => {
    // Foot actions are teleported to document.body by TfoDetailPanel.
    const { wrapper } = mountPanel({ show: true, agent: sampleAgent })
    const buttons = Array.from(
      document.querySelectorAll('button'),
    ) as HTMLButtonElement[]
    const viewLogsBtn = buttons.find((b) => b.textContent?.includes('View Logs'))
    expect(viewLogsBtn).toBeTruthy()
    viewLogsBtn!.click()
    await nextTick()
    expect(wrapper.emitted('view-logs')).toBeTruthy()
  })

  it('renders AgentDetailsInfo async section when agent provided', () => {
    const { wrapper } = mountPanel({ show: true, agent: sampleAgent })
    expect(wrapper.findComponent({ name: 'AgentDetailsInfo' }).exists()).toBe(true)
  })

  it('renders AgentDetailsCharts async section', () => {
    const { wrapper } = mountPanel({ show: true, agent: sampleAgent })
    expect(wrapper.findComponent({ name: 'AgentDetailsCharts' }).exists()).toBe(true)
  })

  it('renders AgentDetailsEvents async section', () => {
    const { wrapper } = mountPanel({ show: true, agent: sampleAgent })
    expect(wrapper.findComponent({ name: 'AgentDetailsEvents' }).exists()).toBe(true)
  })

  it('renders AgentDetailsRawJson async section', () => {
    const { wrapper } = mountPanel({ show: true, agent: sampleAgent })
    expect(wrapper.findComponent({ name: 'AgentDetailsRawJson' }).exists()).toBe(true)
  })
})
