import { Injectable } from '@nestjs/common';
import { MySQLMetricsRepository } from '../../infrastructure/persistence/repositories/MySQLMetricsRepository';

@Injectable()
export class SchemaMonitoringService {
  constructor(private readonly metricsRepo: MySQLMetricsRepository) {}

  async getSchemaOverview(instanceId: string) {
    return this.metricsRepo.getSchemaStats(instanceId);
  }

  async getTableDetails(instanceId: string, database: string, table: string) {
    return this.metricsRepo.getTableDetails(instanceId, database, table);
  }
}
