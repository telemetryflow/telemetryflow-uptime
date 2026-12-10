import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

// ── Ingestion DTOs ──────────────────────────────────────────────────────────

export class SnapshotResourceDto {
  @ApiProperty({ description: 'Kubernetes kind (Pod, Service, Deployment, …)' })
  @IsString()
  kind!: string;

  @ApiPropertyOptional({ description: 'apiVersion of the resource' })
  @IsOptional()
  @IsString()
  apiVersion?: string;

  @ApiProperty({ description: 'Object metadata (name, namespace, labels, ownerReferences)' })
  metadata!: Record<string, any>;

  @ApiPropertyOptional({ description: 'Resource spec' })
  @IsOptional()
  spec?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Resource status' })
  @IsOptional()
  status?: Record<string, any>;

  @ApiPropertyOptional({ description: 'Optional agent-computed relationship hints' })
  @IsOptional()
  relationshipsHints?: Record<string, any>;
}

export class IngestSnapshotDto {
  @ApiProperty({ description: 'Cluster id this snapshot belongs to' })
  @IsString()
  clusterId!: string;

  @ApiPropertyOptional({ description: 'View mode', enum: ['resources', 'traffic'] })
  @IsOptional()
  @IsIn(['resources', 'traffic'])
  viewMode?: 'resources' | 'traffic';

  @ApiProperty({ type: [SnapshotResourceDto], description: 'Kubernetes resources' })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SnapshotResourceDto)
  resources!: SnapshotResourceDto[];
}

// ── Read query DTOs ─────────────────────────────────────────────────────────

export class GetTopologyQueryDto {
  @ApiProperty({ description: 'Cluster id' })
  @IsString()
  clusterId!: string;

  @ApiPropertyOptional({ description: 'Comma-separated namespace filter' })
  @IsOptional()
  @IsString()
  namespace?: string;

  @ApiPropertyOptional({ description: 'View mode', enum: ['resources', 'traffic'] })
  @IsOptional()
  @IsIn(['resources', 'traffic'])
  view?: 'resources' | 'traffic';

  @ApiPropertyOptional({ description: 'Filter edges by policy effect', enum: ['allowed', 'blocked', 'unprotected'] })
  @IsOptional()
  @IsIn(['allowed', 'blocked', 'unprotected'])
  policyEffect?: string;

  @ApiPropertyOptional({ description: 'Bi-temporal cutoff (ISO-8601); newest snapshot at/before this' })
  @IsOptional()
  @IsISO8601()
  asOf?: string;
}

export class NeighborhoodQueryDto {
  @ApiProperty({ description: 'Root node id (`cluster:ns:kind:name`)' })
  @IsString()
  nodeId!: string;

  @ApiPropertyOptional({ description: 'Hop depth (1–5)', default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  depth?: number;
}

export class RelationshipsQueryDto {
  @ApiProperty({ description: 'Cluster id' })
  @IsString()
  clusterId!: string;

  @ApiProperty({ description: 'Namespace of the resource' })
  @IsString()
  namespace!: string;

  @ApiProperty({ description: 'Resource kind' })
  @IsString()
  kind!: string;

  @ApiProperty({ description: 'Resource name' })
  @IsString()
  name!: string;
}

export class PolicyEffectQueryDto {
  @ApiProperty({ description: 'Cluster id' })
  @IsString()
  clusterId!: string;

  @ApiProperty({ description: 'Namespace' })
  @IsString()
  namespace!: string;

  @ApiProperty({ description: 'Target workload name' })
  @IsString()
  workload!: string;
}

export class TopologyDiffQueryDto {
  @ApiProperty({ description: 'Cluster id' })
  @IsString()
  clusterId!: string;

  @ApiProperty({ description: 'From cutoff (ISO-8601)' })
  @IsISO8601()
  from!: string;

  @ApiProperty({ description: 'To cutoff (ISO-8601)' })
  @IsISO8601()
  to!: string;
}
