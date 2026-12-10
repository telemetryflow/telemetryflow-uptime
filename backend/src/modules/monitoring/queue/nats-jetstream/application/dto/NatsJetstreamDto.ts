/**
 * Application-layer DTOs for NATS JetStream monitoring.
 */

export interface NatsJetstreamInstanceSummaryDto {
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

export interface NatsJetstreamMetricPointDto {
  timestamp: string;
  metricName: string;
  value: number;
  labels: Record<string, string>;
}
