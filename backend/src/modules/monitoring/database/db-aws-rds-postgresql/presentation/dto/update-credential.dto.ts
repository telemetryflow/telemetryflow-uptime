import {
  IsString,
  IsOptional,
  Length,
} from 'class-validator';

export class UpdateCredentialDto {
  @IsString()
  @IsOptional()
  @Length(1, 255)
  name?: string;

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
  @IsOptional()
  @Length(1, 50)
  region?: string;
}
