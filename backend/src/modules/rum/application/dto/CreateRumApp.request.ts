import {
  ArrayMaxSize,
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

/**
 * Input DTO for creating a RUM app. Origins are validated for shape here (input layer);
 * the OriginAllowlist value object enforces the strict pattern rules in the domain.
 */
export class CreateRumAppRequest {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  origins?: string[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(1)
  samplingHeadRate?: number;
}
