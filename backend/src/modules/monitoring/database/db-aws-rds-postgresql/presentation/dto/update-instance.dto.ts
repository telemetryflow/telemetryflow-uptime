import {
  IsString,
  IsBoolean,
  IsOptional,
  Length,
} from 'class-validator';

export class UpdateRdsPgInstanceDto {
  @IsString()
  @IsOptional()
  @Length(1, 255)
  displayName?: string;

  @IsBoolean()
  @IsOptional()
  collectionEnabled?: boolean;

  @IsString()
  @IsOptional()
  @Length(1, 255)
  agentConnectionId?: string;
}
