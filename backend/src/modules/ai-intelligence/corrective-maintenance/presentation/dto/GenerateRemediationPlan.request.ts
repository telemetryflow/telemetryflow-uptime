import { IsString, IsOptional, IsBoolean, IsUUID, IsObject } from "class-validator";

export class GenerateRemediationPlanRequestDto {
  @IsString()
  triggerType: string;

  @IsOptional()
  @IsUUID()
  triggerSourceId?: string;

  @IsOptional()
  @IsObject()
  triggerContext?: Record<string, unknown>;

  @IsOptional()
  @IsUUID()
  workspaceId?: string;

  @IsOptional()
  @IsBoolean()
  notifyOnCreate?: boolean;
}
