import { IsDateString, IsOptional, IsUUID } from 'class-validator';

export class GetReplicationChannelsQuery {
  @IsUUID()
  instanceId: string;

  @IsOptional()
  @IsDateString()
  from?: Date;

  @IsOptional()
  @IsDateString()
  to?: Date;

  organizationId: string;

  constructor(instanceId: string, organizationId: string, from?: Date, to?: Date) {
    this.instanceId = instanceId;
    this.organizationId = organizationId;
    this.from = from || new Date(Date.now() - 3600_000); // Default 1 hour ago
    this.to = to || new Date();
  }
}
