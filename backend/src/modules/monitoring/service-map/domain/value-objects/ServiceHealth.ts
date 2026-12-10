export interface ServiceHealth {
  serviceId: string;
  healthScore: number;
  uptime: number;
  avgLatency: number;
  errorRate: number;
  requestRate: number;
  lastCheckedAt: Date;
}
