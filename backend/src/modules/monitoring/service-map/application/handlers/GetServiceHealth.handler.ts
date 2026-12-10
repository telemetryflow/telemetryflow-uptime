import { IQueryHandler, QueryHandler } from "@nestjs/cqrs";
import { Inject, NotFoundException } from "@nestjs/common";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { GetServiceHealthQuery } from "../queries";
import {
  SERVICE_REPOSITORY,
  IServiceRepository,
} from "../../domain/repositories";
import { ServiceHealth } from "../../domain/value-objects/ServiceHealth";

@QueryHandler(GetServiceHealthQuery)
export class GetServiceHealthHandler implements IQueryHandler<GetServiceHealthQuery> {
  constructor(
    @Inject(SERVICE_REPOSITORY)
    private readonly serviceRepository: IServiceRepository,
    @InjectDataSource()
    private readonly dataSource: DataSource,
  ) {}

  async execute(query: GetServiceHealthQuery): Promise<ServiceHealth> {
    const service = await this.serviceRepository.findById(
      query.serviceId,
      query.organizationId,
    );

    if (!service) {
      throw new NotFoundException("Service not found");
    }

    // Query latest metric snapshot from service_map_metrics
    const [latestMetric]: any[] = await this.dataSource.query(
      `SELECT health_score, uptime, avg_latency, error_rate, request_rate, timestamp
       FROM service_map_metrics
       WHERE service_id = $1 AND organization_id = $2
       ORDER BY timestamp DESC
       LIMIT 1`,
      [service.id, query.organizationId],
    );

    return {
      serviceId: service.id,
      healthScore: latestMetric
        ? parseFloat(latestMetric.health_score) || 100
        : 100,
      uptime: latestMetric ? parseFloat(latestMetric.uptime) || 99.9 : 99.9,
      avgLatency: latestMetric ? parseFloat(latestMetric.avg_latency) || 0 : 0,
      errorRate: latestMetric ? parseFloat(latestMetric.error_rate) || 0 : 0,
      requestRate: latestMetric
        ? parseFloat(latestMetric.request_rate) || 0
        : 0,
      lastCheckedAt: latestMetric?.timestamp
        ? new Date(latestMetric.timestamp)
        : new Date(),
    };
  }
}
