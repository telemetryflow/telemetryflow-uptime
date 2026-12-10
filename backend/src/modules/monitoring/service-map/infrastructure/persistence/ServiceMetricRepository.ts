import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository, Between } from "typeorm";
import { ServiceMetricEntity } from "./entities/ServiceMetric.entity";

export const SERVICE_METRIC_REPOSITORY = "SERVICE_METRIC_REPOSITORY";

@Injectable()
export class ServiceMetricRepository {
  constructor(
    @InjectRepository(ServiceMetricEntity)
    private readonly repository: Repository<ServiceMetricEntity>,
  ) {}

  async findByServiceId(
    serviceId: string,
    from: Date,
    to: Date,
  ): Promise<ServiceMetricEntity[]> {
    return this.repository.find({
      where: {
        serviceId,
        timestamp: Between(from, to),
      },
      order: { timestamp: "DESC" },
    });
  }

  async create(metric: Partial<ServiceMetricEntity>): Promise<ServiceMetricEntity> {
    const entity = this.repository.create(metric);
    return this.repository.save(entity);
  }
}
