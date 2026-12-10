import { IsString, IsNotEmpty, IsOptional, IsObject, MaxLength } from "class-validator";

export class CreateCloudAccountRequest {
  @IsString() @IsNotEmpty() @MaxLength(255)
  name: string;

  @IsString() @IsNotEmpty()
  provider: string;

  @IsOptional() @IsString() @MaxLength(255)
  accountIdentifier?: string;

  @IsObject()
  credentials: Record<string, any>;

  @IsOptional() @IsObject()
  syncConfig?: Record<string, any>;

  @IsOptional() @IsString()
  workspaceId?: string;
}
