import { Injectable } from '@nestjs/common';
import { MySQLMetricsRepository } from '../../infrastructure/persistence/repositories/MySQLMetricsRepository';
import { DigestRow, MetricDataPoint } from '../../domain/repositories/IMySQLMetricsRepository';

@Injectable()
export class QueryAnalyticsService {
  constructor(private readonly metricsRepo: MySQLMetricsRepository) {}

  async listDigests(organizationId: string, instanceId: string, from: string, to: string, sort: string, order: string, schema?: string, page?: number, pageSize?: number): Promise<{ rows: DigestRow[]; total: number }> {
    return this.metricsRepo.queryDigests(organizationId, instanceId, from, to, sort, order, schema, page, pageSize);
  }

  async getDigestDetail(organizationId: string, instanceId: string, digest: string, from: string, to: string): Promise<DigestRow | null> {
    return this.metricsRepo.getDigestDetail(organizationId, instanceId, digest, from, to);
  }

  async getDigestTrend(organizationId: string, instanceId: string, digest: string, from: string, to: string): Promise<MetricDataPoint[]> {
    return this.metricsRepo.getDigestTrend(organizationId, instanceId, digest, from, to);
  }
}
