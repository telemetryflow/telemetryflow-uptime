import {
  IsString,
  IsUUID,
  IsOptional,
  IsEnum,
  Length,
} from 'class-validator';

export class CreateCredentialDto {
  @IsString()
  @Length(1, 255)
  name: string;

  @IsEnum(['access_key', 'role_assumption'])
  credentialType: 'access_key' | 'role_assumption';

  @IsString()
  @IsOptional()
  @Length(1, 255)
  accessKeyId?: string;

  @IsString()
  @IsOptional()
  @Length(1, 512)
  secretAccessKey?: string;

  @IsString()
  @IsOptional()
  @Length(1, 512)
  roleArn?: string;

  @IsString()
  @IsOptional()
  @Length(1, 255)
  externalId?: string;

  @IsString()
  @Length(1, 50)
  region: string;

  @IsUUID()
  @IsOptional()
  workspaceId?: string;
}
