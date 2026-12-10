import { iamClient } from "./iam";
import { config } from "@/config";

const BASE = "/irm";

export type IrmIncidentSeverity = "critical" | "warning" | "info";
export type IrmIncidentStatus = "open" | "acknowledged" | "resolved";

export interface IrmIncident {
  id: string;
  correlationKey: string;
  title: string;
  severity: IrmIncidentSeverity;
  status: IrmIncidentStatus;
  alertCount: number;
  firstSeenAt: string;
  lastSeenAt: string;
  acknowledgedAt: string | null;
  resolvedAt: string | null;
}

export interface IrmIncidentSummary {
  open: number;
  acknowledged: number;
  resolved: number;
  active: number;
  total: number;
}

export interface IrmIncidentsResponse {
  items: IrmIncident[];
  total: number;
}

export interface CorrelateResult {
  created: number;
  updated: number;
  activeAlerts: number;
}

export interface ListIncidentsParams {
  page?: number;
  pageSize?: number;
  status?: IrmIncidentStatus;
  severity?: IrmIncidentSeverity;
}

// ── Mock data (config.useMock) ───────────────────────────────────────────────
const nowIso = () => new Date().toISOString();
export const mockIrmIncidents: IrmIncident[] = [
  {
    id: "inc-1",
    correlationKey: "rule-cpu",
    title: "High CPU across web tier",
    severity: "critical",
    status: "open",
    alertCount: 3,
    firstSeenAt: nowIso(),
    lastSeenAt: nowIso(),
    acknowledgedAt: null,
    resolvedAt: null,
  },
  {
    id: "inc-2",
    correlationKey: "rule-disk",
    title: "Disk almost full on db-1",
    severity: "warning",
    status: "acknowledged",
    alertCount: 1,
    firstSeenAt: nowIso(),
    lastSeenAt: nowIso(),
    acknowledgedAt: nowIso(),
    resolvedAt: null,
  },
];

function mockSummary(): IrmIncidentSummary {
  const open = mockIrmIncidents.filter((i) => i.status === "open").length;
  const acknowledged = mockIrmIncidents.filter((i) => i.status === "acknowledged").length;
  const resolved = mockIrmIncidents.filter((i) => i.status === "resolved").length;
  return { open, acknowledged, resolved, active: open + acknowledged, total: mockIrmIncidents.length };
}

export const irmApi = {
  async getStatus(): Promise<{ feature: string; enabled: boolean }> {
    if (config.useMock) return { feature: "incident_response", enabled: true };
    return iamClient.get(`${BASE}/status`);
  },

  async getIncidentSummary(): Promise<IrmIncidentSummary> {
    if (config.useMock) return mockSummary();
    return iamClient.get(`${BASE}/incidents/summary`);
  },

  async listIncidents(params: ListIncidentsParams = {}): Promise<IrmIncidentsResponse> {
    if (config.useMock) {
      return { items: mockIrmIncidents, total: mockIrmIncidents.length };
    }
    return iamClient.get(`${BASE}/incidents`, { params });
  },

  async correlate(): Promise<CorrelateResult> {
    if (config.useMock) return { created: 0, updated: 0, activeAlerts: 0 };
    return iamClient.post(`${BASE}/incidents/correlate`, {});
  },

  async acknowledgeIncident(id: string): Promise<IrmIncident> {
    return iamClient.post(`${BASE}/incidents/${id}/acknowledge`, {});
  },

  async resolveIncident(id: string): Promise<IrmIncident> {
    return iamClient.post(`${BASE}/incidents/${id}/resolve`, {});
  },
};
