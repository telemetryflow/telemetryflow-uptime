import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Inject } from "@nestjs/common";
import { GetClickHouseInstanceByIdQuery } from "./get-clickhouse-instance-by-id.query";
import { ClickHouseInstance as ClickHouseInstanceMetadata } from "../../domain/entities/clickhouse-instance.entity";
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from "../../../db-inventory/domain/repositories/IDatabaseInstanceRepository";
import { DatabaseInstanceId } from "../../../db-inventory/domain/value-objects/DatabaseInstanceId";

export interface ClickHouseInstanceDetail {
  id: string;
  name: string;
  host: string;
  port: number;
  status: string;
  version: string;
  lastSeenAt: Date;
  provider: string;
  environment: string;
  httpPort: number;
  nativePort: number;
  clusterName: string;
  metadata: Record<string, unknown>;
  organizationId: string;
  createdAt: Date;
}

@QueryHandler(GetClickHouseInstanceByIdQuery)
@Injectable()
export class GetClickHouseInstanceByIdHandler
  implements IQueryHandler<GetClickHouseInstanceByIdQuery>
{
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IDatabaseInstanceRepository,
    @InjectRepository(ClickHouseInstanceMetadata)
    private readonly metadataRepo: Repository<ClickHouseInstanceMetadata>,
  ) {}

  async execute(query: GetClickHouseInstanceByIdQuery): Promise<ClickHouseInstanceDetail> {
    const instance = await this.instanceRepo.findById(
      DatabaseInstanceId.create(query.id),
    );
    if (!instance || instance.organizationId !== query.organizationId) {
      throw new NotFoundException(`ClickHouse instance "${query.id}" not found`);
    }

    const metadata = await this.metadataRepo.findOne({
      where: { instanceId: query.id },
    });

    return {
      id: instance.id.value,
      name: instance.name,
      host: instance.host,
      port: instance.port,
      status: instance.status,
      version: instance.version,
      lastSeenAt: instance.lastSeenAt,
      provider: instance.provider,
      environment: instance.environment,
      httpPort: metadata?.httpPort ?? 8123,
      nativePort: metadata?.nativePort ?? 9000,
      clusterName: metadata?.clusterName,
      metadata: instance.metadata,
      organizationId: instance.organizationId,
      createdAt: instance.createdAt,
    };
  }
}
