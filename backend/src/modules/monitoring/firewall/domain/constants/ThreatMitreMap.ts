/**
 * Curated mapping from firewall `threat_type` (normalized lower-kebab) to a
 * MITRE ATT&CK technique ID, surfaced on the Threat Feed for hunt/triage.
 *
 * Kept intentionally small and hand-curated for Wave 1; extend as vendor
 * connectors surface more signature families.
 */
export const THREAT_MITRE_MAP: Readonly<Record<string, string>> = {
  'sql-injection': 'T1190', // Exploit Public-Facing Application
  'command-injection': 'T1190',
  'xss': 'T1059', // Command and Scripting Interpreter
  'port-scan': 'T1046', // Network Service Discovery
  'host-sweep': 'T1046',
  'brute-force': 'T1110', // Brute Force
  'credential-stuffing': 'T1110',
  'malware': 'T1204', // User Execution
  'ransomware': 'T1486', // Data Encrypted for Impact
  'c2': 'T1071', // Application Layer Protocol (Command and Control)
  'command-and-control': 'T1071',
  'data-exfiltration': 'T1041', // Exfiltration Over C2 Channel
  'dns-tunneling': 'T1071.004', // DNS
  'ddos': 'T1498', // Network Denial of Service
  'dos': 'T1499', // Endpoint Denial of Service
  'phishing': 'T1566', // Phishing
  'lateral-movement': 'T1021', // Remote Services
  'privilege-escalation': 'T1068', // Exploitation for Privilege Escalation
  'brute-force-vpn': 'T1133', // External Remote Services
  'brute-force-rdp': 'T1021.001',
  'spyware': 'T1055', // Process Injection
  'botnet': 'T1584', // Compromise Infrastructure
  'brute-force-ssh': 'T1110',
};

/** Fallback technique when a threat_type is not in the curated map. */
export const UNMAPPED_MITRE_TECHNIQUE = '';

/** Normalize a raw threat_type into the map key form (lower, kebab). */
export function normalizeThreatType(raw: string): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/[\s_]+/g, '-')
    .replace(/[^a-z0-9.-]/g, '');
}

/** Resolve a MITRE technique for a raw threat_type (or empty string). */
export function resolveMitreTechnique(threatType: string): string {
  const key = normalizeThreatType(threatType);
  return THREAT_MITRE_MAP[key] ?? UNMAPPED_MITRE_TECHNIQUE;
}
