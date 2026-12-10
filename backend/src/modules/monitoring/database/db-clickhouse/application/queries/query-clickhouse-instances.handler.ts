import { QueryHandler, IQueryHandler } from "@nestjs/cqrs";
import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Inject } from "@nestjs/common";
import { QueryClickHouseInstancesQuery } from "./query-clickhouse-instances.query";
import { ClickHouseInstance as ClickHouseInstanceMetadata } from "../../domain/entities/clickhouse-instance.entity";
import {
  IDatabaseInstanceRepository,
  DATABASE_INSTANCE_REPOSITORY,
} from "../../../db-inventory/domain/repositories/IDatabaseInstanceRepository";
import { DatabaseInstance } from "../../../db-inventory/domain/aggregates/DatabaseInstance";
import { ClickHouseInstanceDetail } from "./get-clickhouse-instance-by-id.handler";

export interface PaginatedInstances {
  data: ClickHouseInstanceDetail[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

@QueryHandler(QueryClickHouseInstancesQuery)
@Injectable()
export class QueryClickHouseInstancesHandler
  implements IQueryHandler<QueryClickHouseInstancesQuery>
{
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IDatabaseInstanceRepository,
    @InjectRepository(ClickHouseInstanceMetadata)
    private readonly metadataRepo: Repository<ClickHouseInstanceMetadata>,
  ) {}

  async execute(query: QueryClickHouseInstancesQuery): Promise<PaginatedInstances> {
    const { organizationId, page, limit, status, clusterName, sortBy, sortOrder } = query;

    const filters: any = { type: ["clickhouse"] };
    if (status) filters.status = [status];

    const result = await this.instanceRepo.findAll(
      organizationId,
      filters,
      {
        page,
        limit,
        sortBy: sortBy === "clusterName" ? "createdAt" : sortBy,
        sortDir: sortOrder,
      },
    );

    const instanceIds = result.instances.map((i: DatabaseInstance) => i.id.value);
    const metadataList = instanceIds.length > 0
      ? await this.metadataRepo.find({ where: instanceIds.map((id) => ({ instanceId: id })) })
      : [];

    const metadataMap = new Map(metadataList.map((m) => [m.instanceId, m]));

    let data: ClickHouseInstanceDetail[] = result.instances.map((inst: DatabaseInstance) => {
      const meta = metadataMap.get(inst.id.value);
      return {
        id: inst.id.value,
        name: inst.name,
        host: inst.host,
        port: inst.port,
        status: inst.status,
        version: inst.version,
        lastSeenAt: inst.lastSeenAt,
        provider: inst.provider,
        environment: inst.environment,
        httpPort: meta?.httpPort ?? 8123,
        nativePort: meta?.nativePort ?? 9000,
        clusterName: meta?.clusterName,
        metadata: inst.metadata,
        organizationId: inst.organizationId,
        createdAt: inst.createdAt,
      };
    });

    if (clusterName) {
      data = data.filter((d) => d.clusterName === clusterName);
    }

    return {
      data,
      total: result.total,
      page,
      limit,
      totalPages: Math.ceil(result.total / limit),
    };
  }
}
