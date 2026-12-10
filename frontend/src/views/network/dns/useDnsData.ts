/**
 * useDnsData — state, filters, and query analytics for the DNS Monitoring page.
 */
import { ref, computed, onMounted } from 'vue'
import { getDnsRecords, type DnsRecord } from '@/api/network-monitoring'

export interface TopDomainItem {
  label: string
  value: number
  displayValue?: string
  percent: number
  color?: string
}

export interface ZoneHealthRow {
  zone: string
  records: number
  queries24h: number
  avgResponseMs: number
  nxdomainRate: number
}

export function useDnsData() {
  const loading = ref(false)
  const records = ref<DnsRecord[]>([])
  const recordTypeFilter = ref<string[]>([])
  const search = ref('')

  async function load() {
    loading.value = true
    try {
      records.value = await getDnsRecords()
    } catch {
      // surfaces via empty state
    } finally {
      loading.value = false
    }
  }
  onMounted(load)

  // ── KPIs ──────────────────────────────────────────────────────────────
  const totalQueries = computed(() => records.value.reduce((s, r) => s + r.queryCount24h, 0))
  const avgRtt = computed(() => {
    if (!records.value.length) return 0
    return records.value.reduce((s, r) => s + r.avgResponseMs, 0) / records.value.length
  })
  const p99Rtt = computed(() => Math.max(...records.value.map((r) => r.p99ResponseMs), 0))
  const nxdomainCount = computed(() => records.value.filter((r) => r.nxdomainRate > 0.05).length)

  // ── Top domains by query volume ───────────────────────────────────────
  const topDomains = computed<TopDomainItem[]>(() => {
    const sorted = [...records.value].sort((a, b) => b.queryCount24h - a.queryCount24h).slice(0, 8)
    const max = sorted[0]?.queryCount24h ?? 1
    return sorted.map((r) => ({
      label: r.name,
      value: r.queryCount24h,
      displayValue: r.queryCount24h.toLocaleString(),
      percent: max ? Math.round((r.queryCount24h / max) * 100) : 0,
      color: r.nxdomainRate > 0.05 ? '#ef4444' : '#3b82f6',
    }))
  })

  // ── Query volume by record type (chart) ───────────────────────────────
  const queryVolumeByType = computed(() => {
    const byType = new Map<string, number>()
    for (const r of records.value) byType.set(r.type, (byType.get(r.type) ?? 0) + r.queryCount24h)
    const entries = [...byType.entries()].sort((a, b) => b[1] - a[1])
    return { types: entries.map(([t]) => t), counts: entries.map(([, c]) => c) }
  })

  // ── Zone (resolver) health rollup ─────────────────────────────────────
  const zoneHealth = computed<ZoneHealthRow[]>(() => {
    const zones = new Map<string, DnsRecord[]>()
    for (const r of records.value) {
      if (!zones.has(r.zone)) zones.set(r.zone, [])
      zones.get(r.zone)!.push(r)
    }
    return [...zones.entries()]
      .map(([zone, rs]) => ({
        zone,
        records: rs.length,
        queries24h: rs.reduce((s, r) => s + r.queryCount24h, 0),
        avgResponseMs: rs.reduce((s, r) => s + r.avgResponseMs, 0) / rs.length,
        nxdomainRate: rs.reduce((s, r) => s + r.nxdomainRate, 0) / rs.length,
      }))
      .sort((a, b) => b.queries24h - a.queries24h)
  })

  const filteredRecords = computed(() =>
    records.value.filter((r) =>
      (!recordTypeFilter.value.length || recordTypeFilter.value.includes(r.type)) &&
      (!search.value || r.name.toLowerCase().includes(search.value.toLowerCase()) || r.value.includes(search.value)),
    ),
  )

  return {
    loading, records, filteredRecords,
    search, recordTypeFilter,
    totalQueries, avgRtt, p99Rtt, nxdomainCount,
    topDomains, queryVolumeByType, zoneHealth,
    reload: load,
  }
}
