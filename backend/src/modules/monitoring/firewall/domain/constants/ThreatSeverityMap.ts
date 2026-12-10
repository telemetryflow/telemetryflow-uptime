import { normalizeThreatType } from './ThreatMitreMap';

/**
 * Default severity (0–10 scale) per firewall `threat_type`, used when the agent
 * does not supply an explicit severity on a threat event.
 */
export const THREAT_SEVERITY_MAP: Readonly<Record<string, number>> = {
  'sql-injection': 9,
  'command-injection': 9,
  'ransomware': 10,
  'malware': 8,
  'c2': 9,
  'command-and-control': 9,
  'data-exfiltration': 9,
  'dns-tunneling': 7,
  'ddos': 8,
  'dos': 7,
  'brute-force': 6,
  'credential-stuffing': 7,
  'phishing': 7,
  'port-scan': 4,
  'host-sweep': 4,
  'xss': 6,
  'lateral-movement': 8,
  'privilege-escalation': 9,
  'spyware': 7,
  'botnet': 8,
};

/** Severity used when a threat_type is not in the map. */
export const DEFAULT_THREAT_SEVERITY = 5;

/** Clamp helper for externally-supplied severity values. */
export function clampSeverity(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_THREAT_SEVERITY;
  return Math.max(0, Math.min(10, Math.round(value)));
}

/** Resolve a default severity for a raw threat_type. */
export function resolveDefaultSeverity(threatType: string): number {
  const key = normalizeThreatType(threatType);
  return THREAT_SEVERITY_MAP[key] ?? DEFAULT_THREAT_SEVERITY;
}
