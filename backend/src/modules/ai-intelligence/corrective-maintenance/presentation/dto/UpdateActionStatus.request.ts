import { IsString, IsOptional } from "class-validator";

export class UpdateActionStatusRequestDto {
  @IsString()
  status: string;

  @IsOptional()
  @IsString()
  failureReason?: string;
}
