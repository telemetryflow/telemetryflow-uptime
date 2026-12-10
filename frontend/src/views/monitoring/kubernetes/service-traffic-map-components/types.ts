// Shared row shape for the Service Traffic Map page + detail drawer.
export interface ServiceTrafficRow {
  id: string;
  source: string;
  target: string;
  protocol: string;
  rps: number;
  errorRate: number;
  avgLatency: number;
  status: "healthy" | "degraded" | "down";
}
