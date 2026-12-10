/**
 * Investigate Network Anomaly Request DTO
 *
 * Body for POST llm/insights/investigate-network-anomaly. Context type is fixed
 * to `network-map` server-side, so the caller only optionally scopes the
 * investigation (a device/node id) and the time window.
 */
import { IsString, IsOptional, IsUUID, IsDateString } from "class-validator";
import { ApiPropertyOptional } from "@nestjs/swagger";

export class InvestigateNetworkAnomalyRequestDto {
  @ApiPropertyOptional({
    description: "Scope the investigation to a single device/node id",
  })
  @IsOptional()
  @IsString()
  contextId?: string;

  @ApiPropertyOptional({ description: "LLM Provider ID to use" })
  @IsOptional()
  @IsUUID()
  providerId?: string;

  @ApiPropertyOptional({ description: "Start of time range (ISO 8601)" })
  @IsOptional()
  @IsDateString()
  timeFrom?: string;

  @ApiPropertyOptional({ description: "End of time range (ISO 8601)" })
  @IsOptional()
  @IsDateString()
  timeTo?: string;
}
