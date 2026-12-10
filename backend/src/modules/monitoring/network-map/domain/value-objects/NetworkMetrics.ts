export interface NetworkMetrics {
  nodeId: string;
  cpuUsage?: number;
  memoryUsage?: number;
  diskUsage?: number;
  networkIn?: number;
  networkOut?: number;
  activeConnections?: number;
  requestRate?: number;
  errorRate?: number;
  timestamp: Date;
}
