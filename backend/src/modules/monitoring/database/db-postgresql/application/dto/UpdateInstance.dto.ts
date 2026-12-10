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
import { ApiPropertyOptional } from '@nestjs/swagger';

const SSL_MODES = ['disable', 'allow', 'prefer', 'require', 'verify-ca', 'verify-full'] as const;
const PROVIDERS = ['self-hosted', 'aws-rds', 'aws-aurora', 'gcp-cloudsql', 'gcp-alloydb', 'azure', 'azure-managed-instance', 'azure-cosmosdb', 'docker', 'kubernetes', 'other'] as const;

export class UpdateSslConfigDto {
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

export class UpdateCollectionConfigDto {
  @ApiPropertyOptional({ description: 'Metrics collection interval in seconds' })
  @IsOptional()
  @IsNumber()
  @Min(5)
  @Max(3600)
  metricsIntervalSeconds?: number;

  @ApiPropertyOptional({ description: 'Query stats collection interval in seconds' })
  @IsOptional()
  @IsNumber()
  @Min(10)
  @Max(3600)
  queryStatsIntervalSeconds?: number;

  @ApiPropertyOptional({ description: 'Table stats collection interval in seconds' })
  @IsOptional()
  @IsNumber()
  @Min(60)
  @Max(86400)
  tableStatsIntervalSeconds?: number;

  @ApiPropertyOptional({ description: 'Whether query text collection is enabled' })
  @IsOptional()
  @IsBoolean()
  collectQueryText?: boolean;

  @ApiPropertyOptional({ description: 'Max query text length' })
  @IsOptional()
  @IsNumber()
  @Min(100)
  @Max(65536)
  maxQueryTextLength?: number;

  @ApiPropertyOptional({ description: 'Collect EXPLAIN plans for slow queries' })
  @IsOptional()
  @IsBoolean()
  collectExplainPlans?: boolean;

  @ApiPropertyOptional({ description: 'Slow query threshold in milliseconds' })
  @IsOptional()
  @IsNumber()
  @Min(1)
  slowQueryThresholdMs?: number;

  @ApiPropertyOptional({ description: 'Databases to include', type: [String] })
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

  @ApiPropertyOptional({ description: 'Collect system table stats' })
  @IsOptional()
  @IsBoolean()
  collectSystemTables?: boolean;
}

export class UpdatePgInstanceDto {
  @ApiPropertyOptional({ description: 'Unique instance name' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Human-readable display name' })
  @IsOptional()
  @IsString()
  displayName?: string;

  @ApiPropertyOptional({ description: 'Database host' })
  @IsOptional()
  @IsString()
  host?: string;

  @ApiPropertyOptional({ description: 'Database port' })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(65535)
  @Type(() => Number)
  port?: number;

  @ApiPropertyOptional({ description: 'Database user' })
  @IsOptional()
  @IsString()
  user?: string;

  @ApiPropertyOptional({ description: 'Database password' })
  @IsOptional()
  @IsString()
  password?: string;

  @ApiPropertyOptional({ description: 'Default database name' })
  @IsOptional()
  @IsString()
  dbname?: string;

  @ApiPropertyOptional({ description: 'SSL mode', enum: SSL_MODES })
  @IsOptional()
  @IsIn(SSL_MODES)
  sslmode?: string;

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
  @Type(() => UpdateCollectionConfigDto)
  collectionConfig?: UpdateCollectionConfigDto;

  @ApiPropertyOptional({ description: 'Cloud provider', enum: PROVIDERS })
  @IsOptional()
  @IsIn(PROVIDERS)
  provider?: string;

  @ApiPropertyOptional({ description: 'SSL certificate configuration' })
  @IsOptional()
  @ValidateNested()
  @Type(() => UpdateSslConfigDto)
  sslConfig?: UpdateSslConfigDto;

  @ApiPropertyOptional({ description: 'Cloud region' })
  @IsOptional()
  @IsString()
  region?: string;

  @ApiPropertyOptional({ description: 'Tags', type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  tags?: string[];
}
