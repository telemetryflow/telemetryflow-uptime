import { ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from "class-validator";
import {
  DEPLOYMENT_PROVIDERS,
  DEPLOYMENT_STATUSES,
  DeploymentProvider,
  DeploymentStatusValue,
} from "../../domain/types";

/** Query params for `GET /api/v2/deployments`. */
export class ListDeploymentsRequestDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  service?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  environment?: string;

  @ApiPropertyOptional({ enum: DEPLOYMENT_PROVIDERS })
  @IsOptional()
  @IsIn([...DEPLOYMENT_PROVIDERS])
  provider?: DeploymentProvider;

  @ApiPropertyOptional({ enum: DEPLOYMENT_STATUSES })
  @IsOptional()
  @IsIn([...DEPLOYMENT_STATUSES])
  status?: DeploymentStatusValue;

  @ApiPropertyOptional({ minimum: 1, maximum: 200, default: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;

  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  offset?: number;
}
