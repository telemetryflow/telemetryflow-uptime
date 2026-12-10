/**
 * Application-layer DTOs for NATS Core monitoring.
 */

export interface NatsCoreInstanceSummaryDto {
  id: string;
  name: string;
  type: string;
  host: string;
  port: number;
  status: string;
  lastSeenAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface NatsCoreMetricPointDto {
  timestamp: string;
  metricName: string;
  value: number;
  labels: Record<string, string>;
}
