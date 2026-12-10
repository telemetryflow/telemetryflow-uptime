import {
  IsString,
  IsUUID,
  IsOptional,
  Length,
} from 'class-validator';

export class RegisterRdsPgInstanceDto {
  @IsUUID()
  credentialId: string;

  @IsString()
  @Length(1, 255)
  dbInstanceIdentifier: string;

  @IsString()
  @IsOptional()
  @Length(1, 255)
  displayName?: string;

  @IsString()
  @IsOptional()
  @Length(1, 255)
  agentConnectionId?: string;

  @IsUUID()
  @IsOptional()
  workspaceId?: string;
}
