// =============================================================================
// useTfoFormat — formatting helpers for telemetry values
// =============================================================================

export function formatNumber(n: number, opts: Intl.NumberFormatOptions = {}): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, ...opts }).format(n)
}

export function formatBytes(bytes: number, decimals = 1): string {
  if (bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB', 'EB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(decimals))} ${sizes[i]}`
}

export function formatPercent(n: number, decimals = 1): string {
  return `${n.toFixed(decimals)}%`
}

export function formatMs(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`
  if (ms < 60_000) return `${(ms / 1000).toFixed(2)}s`
  const m = Math.floor(ms / 60_000)
  const s = Math.round((ms % 60_000) / 1000)
  return `${m}m ${s}s`
}

export function formatRps(rps: number): string {
  if (rps < 1) return `${(rps * 60).toFixed(0)}/min`
  if (rps < 1000) return `${rps.toFixed(1)}/s`
  return `${(rps / 1000).toFixed(2)}k/s`
}

export function relativeTime(date: Date | number): string {
  const ts = typeof date === 'number' ? date : date.getTime()
  const diff = Date.now() - ts
  const sec = Math.floor(diff / 1000)
  if (sec < 60) return `${sec}s ago`
  if (sec < 3600) return `${Math.floor(sec / 60)}m ago`
  if (sec < 86_400) return `${Math.floor(sec / 3600)}h ago`
  return `${Math.floor(sec / 86_400)}d ago`
}

export function severityClass(level: string): string {
  const l = level.toLowerCase()
  if (l === 'fatal' || l === 'critical') return 'fatal'
  if (l === 'error' || l === 'err') return 'error'
  if (l === 'warn' || l === 'warning') return 'warning'
  if (l === 'info') return 'info'
  return 'debug'
}
