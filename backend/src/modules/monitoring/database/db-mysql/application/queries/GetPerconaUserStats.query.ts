import { IsDateString, IsOptional, IsUUID } from 'class-validator';

export class GetPerconaUserStatsQuery {
  @IsUUID()
  instanceId: string;

  @IsOptional()
  @IsDateString()
  from?: Date;

  @IsOptional()
  @IsDateString()
  to?: Date;

  organizationId: string;
  sortBy: string;
  order: 'ASC' | 'DESC';
  page: number;
  pageSize: number;

  constructor(
    instanceId: string, organizationId: string, from?: Date, to?: Date,
    sortBy = 'cpu_time', order: 'ASC' | 'DESC' = 'DESC', page = 1, pageSize = 50,
  ) {
    this.instanceId = instanceId;
    this.organizationId = organizationId;
    this.from = from || new Date(Date.now() - 3600_000);
    this.to = to || new Date();
    this.sortBy = sortBy;
    this.order = order;
    this.page = page;
    this.pageSize = pageSize;
  }
}
