import { IsString, IsOptional, IsObject, IsBoolean, MaxLength } from "class-validator";

export class UpdateCloudAccountRequest {
  @IsOptional() @IsString() @MaxLength(255)
  name?: string;

  @IsOptional() @IsString() @MaxLength(255)
  accountIdentifier?: string;

  @IsOptional() @IsObject()
  credentials?: Record<string, any>;

  @IsOptional() @IsObject()
  syncConfig?: Record<string, any>;

  @IsOptional() @IsBoolean()
  isEnabled?: boolean;
}
