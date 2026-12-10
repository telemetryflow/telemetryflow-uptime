import { IQueryHandler, QueryHandler } from '@nestjs/cqrs';
import { Inject } from '@nestjs/common';
import { ListInstancesQuery } from '../queries/ListInstances.query';
import {
  DATABASE_INSTANCE_REPOSITORY,
  IDatabaseInstanceRepository,
} from '../../domain/repositories';
import { DatabaseInstance } from '../../domain/aggregates/DatabaseInstance';
import { InstanceStatusEnum } from '../../domain/value-objects/InstanceStatus';

export interface PaginatedInstances {
  items: DatabaseInstance[];
  total: number;
  page: number;
  pageSize: number;
}

@QueryHandler(ListInstancesQuery)
export class ListInstancesHandler
  implements IQueryHandler<ListInstancesQuery, PaginatedInstances>
{
  constructor(
    @Inject(DATABASE_INSTANCE_REPOSITORY)
    private readonly instanceRepo: IDatabaseInstanceRepository,
  ) {}

  async execute(query: ListInstancesQuery): Promise<PaginatedInstances> {
    let instances: DatabaseInstance[];

    // If filtering by status, use the optimized findByStatus
    if (query.status) {
      const statusValue =
        InstanceStatusEnum[query.status.toUpperCase() as keyof typeof InstanceStatusEnum] ??
        query.status as InstanceStatusEnum;
      instances = await this.instanceRepo.findByStatus(
        query.organizationId,
        statusValue,
      );
    } else {
      instances = await this.instanceRepo.findByOrgId(query.organizationId);
    }

    // Apply provider filter
    if (query.provider) {
      instances = instances.filter(
        (inst) => inst.provider === query.provider,
      );
    }

    // Apply full-text search on name and displayName
    if (query.search) {
      const searchLower = query.search.toLowerCase();
      instances = instances.filter(
        (inst) =>
          inst.name.toLowerCase().includes(searchLower) ||
          (inst.displayName &&
            inst.displayName.toLowerCase().includes(searchLower)),
      );
    }

    // Paginate
    const total = instances.length;
    const offset = (query.page - 1) * query.pageSize;
    const items = instances.slice(offset, offset + query.pageSize);

    return {
      items,
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }
}
