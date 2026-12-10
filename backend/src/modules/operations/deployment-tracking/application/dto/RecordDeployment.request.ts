import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsIn,
  IsISO8601,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";
import {
  DEPLOYMENT_PROVIDERS,
  DEPLOYMENT_STATUSES,
  DeploymentProvider,
  DeploymentStatusValue,
} from "../../domain/types";

/**
 * Body for `POST /api/v2/deployments` (ingestion-key authenticated).
 *
 * SECURITY: this DTO deliberately omits tenant/workspace/project — those are
 * resolved server-side from the ingestion key, never the body (mass-assignment
 * blocked by the global whitelist ValidationPipe). `actor` is a raw identifier
 * that the controller hashes before storage (no raw PII persisted).
 */
export class RecordDeploymentRequestDto {
  @ApiProperty({ description: "Service name (correlates to telemetry service.name)" })
  @IsString()
  @MaxLength(255)
  service: string;

  @ApiProperty({ description: "Deployed version (service.version — correlation join key)" })
  @IsString()
  @MaxLength(255)
  version: string;

  @ApiPropertyOptional({ enum: DEPLOYMENT_PROVIDERS, default: "cli" })
  @IsOptional()
  @IsIn([...DEPLOYMENT_PROVIDERS])
  provider?: DeploymentProvider;

  @ApiPropertyOptional({ description: "Provider run/deployment id (dedup key). Generated if absent." })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  externalId?: string;

  @ApiPropertyOptional({ default: "production" })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  environment?: string;

  @ApiPropertyOptional({ enum: DEPLOYMENT_STATUSES, default: "success" })
  @IsOptional()
  @IsIn([...DEPLOYMENT_STATUSES])
  status?: DeploymentStatusValue;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(64)
  commitSha?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(255)
  commitRef?: string;

  @ApiPropertyOptional({ description: "Raw actor id — hashed server-side before storage" })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  actor?: string;

  @ApiPropertyOptional({ description: "Link to the pipeline run (display-only, never fetched)" })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  url?: string;

  @ApiPropertyOptional({ description: "ISO 8601 start time" })
  @IsOptional()
  @IsISO8601()
  startedAt?: string;

  @ApiPropertyOptional({ description: "ISO 8601 finish time" })
  @IsOptional()
  @IsISO8601()
  finishedAt?: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
