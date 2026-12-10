import {
  IsString,
  IsOptional,
  IsInt,
  IsIn,
  ValidateNested,
  IsArray,
  IsNumber,
  IsBoolean,
  Min,
  Max,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

const SSL_MODES = ['disable', 'allow', 'prefer', 'require', 'verify-ca', 'verify-full'] as const;
const PROVIDERS = ['self-hosted', 'aws-rds', 'aws-aurora', 'gcp-cloudsql', 'gcp-alloydb', 'azure', 'azure-managed-instance', 'azure-cosmosdb', 'docker', 'kubernetes', 'other'] as const;

export class SslConfigDto {
  @ApiPropertyOptional({ description: 'TLS CA certificate' })
  @IsOptional()
  @IsString()
  tlsCaCert?: string;

  @ApiPropertyOptional({ description: 'TLS client certificate' })
  @IsOptional()
  @IsString()
  tlsClientCert?: string;

  @ApiPropertyOptional({ description: 'TLS client key' })
  @IsOptional()
  @IsString()
  tlsClientKey?: string;
}

export class CollectionConfigDto {
  @ApiPropertyOptional({ description: 'Metrics collection interval in seconds', default: 15 })
  @IsOptional()
  @IsNumber()
  @Min(5)
  @Max(3600)
  metricsIntervalSeconds?: number;

  @ApiPropertyOptional({ description: 'Query stats collection interval in seconds', default: 60 })
  @IsOptional()
  @IsNumber()
  @Min(10)
  @Max(3600)
  queryStatsIntervalSeconds?: number;

  @ApiPropertyOptional({ description: 'Table stats collection interval in seconds', default: 300 })
  @IsOptional()
  @IsNumber()
  @Min(60)
  @Max(86400)
  tableStatsIntervalSeconds?: number;

  @ApiPropertyOptional({ description: 'Whether query text collection is enabled', default: true })
  @IsOptional()
  @IsBoolean()
  collectQueryText?: boolean;

  @ApiPropertyOptional({ description: 'Max query text length', default: 4096 })
  @IsOptional()
  @IsNumber()
  @Min(100)
  @Max(65536)
  maxQueryTextLength?: number;

  @ApiPropertyOptional({ description: 'Collect EXPLAIN plans for slow queries', default: false })
  @IsOptional()
  @IsBoolean()
  collectExplainPlans?: boolean;

  @ApiPropertyOptional({ description: 'Slow query threshold in milliseconds', default: 1000 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  slowQueryThresholdMs?: number;

  @ApiPropertyOptional({ description: 'Databases to include (empty = all)', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  includeDatabases?: string[];

  @ApiPropertyOptional({ description: 'Databases to exclude', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  excludeDatabases?: string[];

  @ApiPropertyOptional({ description: 'Schemas to exclude', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  excludeSchemas?: string[];

  @ApiPropertyOptional({ description: 'Collect system table stats', default: false })
  @IsOptional()
  @IsBoolean()
  collectSystemTables?: boolean;
}

export class RegisterPgInstanceDto {
  @ApiProperty({ description: 'Unique instance name' })
  @IsString()
  name: string;

  @ApiPropertyOptional({ description: 'Human-readable display name' })
  @IsOptional()
  @IsString()
  displayName?: string;

  @ApiProperty({ description: 'Database host' })
  @IsString()
  host: string;

  @ApiProperty({ description: 'Database port' })
  @IsInt()
  @Min(1)
  @Max(65535)
  @Type(() => Number)
  port: number;

  @ApiProperty({ description: 'Database user' })
  @IsString()
  user: string;

  @ApiProperty({ description: 'Database password' })
  @IsString()
  password: string;

  @ApiProperty({ description: 'Default database name' })
  @IsString()
  dbname: string;

  @ApiProperty({ description: 'SSL mode', enum: SSL_MODES, default: 'disable' })
  @IsIn(SSL_MODES)
  sslmode: string = 'disable';

  @ApiPropertyOptional({ description: 'TLS CA certificate' })
  @IsOptional()
  @IsString()
  sslCaCert?: string;

  @ApiPropertyOptional({ description: 'TLS client certificate' })
  @IsOptional()
  @IsString()
  sslClientCert?: string;

  @ApiPropertyOptional({ description: 'TLS client key' })
  @IsOptional()
  @IsString()
  sslClientKey?: string;

  @ApiPropertyOptional({ description: 'Collection configuration' })
  @IsOptional()
  @ValidateNested()
  @Type(() => CollectionConfigDto)
  collectionConfig?: CollectionConfigDto;

  @ApiProperty({ description: 'Cloud provider', enum: PROVIDERS, default: 'self-hosted' })
  @IsIn(PROVIDERS)
  provider: string = 'self-hosted';

  @ApiPropertyOptional({ description: 'SSL certificate configuration' })
  @IsOptional()
  @ValidateNested()
  @Type(() => SslConfigDto)
  sslConfig?: SslConfigDto;

  @ApiPropertyOptional({ description: 'Cloud region' })
  @IsOptional()
  @IsString()
  region?: string;

  @ApiPropertyOptional({ description: 'Tags for categorization', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}
