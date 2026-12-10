/**
 * useTrafficData — state and flow analytics for the Traffic Analysis page.
 */
import { ref, computed, onMounted } from 'vue'
import {
  getTopTalkers,
  getConversations,
  type FlowTopTalker,
  type FlowConversation,
} from '@/api/network-monitoring'
import { fmtBytes } from '@/views/network/shared/format'

export interface TopFlowItem {
  label: string
  value: number
  displayValue?: string
  percent: number
  color?: string
}

export interface DonutSegment {
  label: string
  value: number
  color: string
}

const PROTOCOL_COLORS: Record<string, string> = {
  TCP: '#3b82f6',
  UDP: '#8b5cf6',
  ICMP: '#f59e0b',
  GRE: '#10b981',
  ESP: '#14b8a6',
}
const FALLBACK_COLORS = ['#64748b', '#f97316', '#ec4899', '#22d3ee']

export function useTrafficData() {
  const loading = ref(false)
  const talkers = ref<FlowTopTalker[]>([])
  const conversations = ref<FlowConversation[]>([])
  const timeRange = ref('1h')

  async function load() {
    loading.value = true
    try {
      const [t, c] = await Promise.all([getTopTalkers(), getConversations()])
      talkers.value = t
      conversations.value = c
    } catch {
      // surfaces via empty states
    } finally {
      loading.value = false
    }
  }
  onMounted(load)

  // ── KPIs ──────────────────────────────────────────────────────────────
  const totalBytesIn = computed(() => talkers.value.reduce((s, t) => s + t.bytesIn, 0))
  const totalBytesOut = computed(() => talkers.value.reduce((s, t) => s + t.bytesOut, 0))
  const totalFlows = computed(() => talkers.value.reduce((s, t) => s + t.flowCount, 0))
  const conversationCount = computed(() => conversations.value.length)

  // ── Top talkers (sources) ─────────────────────────────────────────────
  const topSources = computed<TopFlowItem[]>(() => {
    const sorted = [...talkers.value]
      .sort((a, b) => b.bytesIn + b.bytesOut - (a.bytesIn + a.bytesOut))
      .slice(0, 8)
    const max = sorted[0] ? sorted[0].bytesIn + sorted[0].bytesOut : 1
    return sorted.map((t) => {
      const total = t.bytesIn + t.bytesOut
      return {
        label: t.hostname ? `${t.ip} · ${t.hostname}` : t.ip,
        value: total,
        displayValue: fmtBytes(total),
        percent: Math.round((total / max) * 100),
        color: '#3b82f6',
      }
    })
  })

  // ── Top destinations (aggregated from conversations) ──────────────────
  const topDestinations = computed<TopFlowItem[]>(() => {
    const byDst = new Map<string, number>()
    for (const c of conversations.value) byDst.set(c.dstIp, (byDst.get(c.dstIp) ?? 0) + c.bytes)
    const sorted = [...byDst.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8)
    const max = sorted[0]?.[1] ?? 1
    return sorted.map(([ip, bytes]) => ({
      label: ip,
      value: bytes,
      displayValue: fmtBytes(bytes),
      percent: Math.round((bytes / max) * 100),
      color: '#8b5cf6',
    }))
  })

  // ── Protocol distribution ─────────────────────────────────────────────
  const protocolSegments = computed<DonutSegment[]>(() => {
    const byProto = new Map<string, number>()
    for (const c of conversations.value) {
      const p = c.protocol.toUpperCase()
      byProto.set(p, (byProto.get(p) ?? 0) + c.bytes)
    }
    return [...byProto.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([proto, bytes], i) => ({
        label: proto,
        value: bytes,
        color: PROTOCOL_COLORS[proto] ?? FALLBACK_COLORS[i % FALLBACK_COLORS.length],
      }))
  })

  return {
    loading, talkers, conversations, timeRange,
    totalBytesIn, totalBytesOut, totalFlows, conversationCount,
    topSources, topDestinations, protocolSegments,
    reload: load, refresh: load,
  }
}
