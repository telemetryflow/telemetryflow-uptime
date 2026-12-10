import { IsDateString, IsOptional, IsUUID, IsIn, IsInt, Min } from 'class-validator';

export class GetUserStatsQuery {
  @IsUUID()
  instanceId: string;

  @IsOptional()
  @IsDateString()
  from?: Date;

  @IsOptional()
  @IsDateString()
  to?: Date;

  @IsOptional()
  @IsIn(['cpu_time', 'rows_read', 'rows_written', 'total_connections', 'busy_time', 'select_commands', 'update_commands'])
  sortBy?: string = 'cpu_time';

  @IsOptional()
  @IsIn(['ASC', 'DESC'])
  order?: 'ASC' | 'DESC' = 'DESC';

  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @IsInt()
  @Min(1)
  pageSize?: number = 50;

  organizationId: string;

  constructor(
    instanceId: string,
    organizationId: string,
    from?: Date,
    to?: Date,
    sortBy?: string,
    order?: 'ASC' | 'DESC',
    page?: number,
    pageSize?: number,
  ) {
    this.instanceId = instanceId;
    this.organizationId = organizationId;
    this.from = from || new Date(Date.now() - 3600_000); // Default 1 hour ago
    this.to = to || new Date();
    this.sortBy = sortBy || 'cpu_time';
    this.order = order || 'DESC';
    this.page = page || 1;
    this.pageSize = pageSize || 50;
  }
}
