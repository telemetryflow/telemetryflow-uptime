import {
  IsString,
  IsOptional,
  IsEnum,
  IsNumber,
  IsBoolean,
  IsObject,
  IsArray,
  IsPort,
  Min,
  Max,
} from "class-validator";

export class RegisterInstanceRequestDto {
  @IsString() name: string;
  @IsOptional() @IsString() displayName: string;
  @IsEnum(["mysql", "mariadb", "percona"]) type: string;
  @IsString() host: string;
  @IsNumber() @IsPort() port: number;
  @IsString() username: string;
  @IsString() password: string;
  @IsOptional() @IsString() databaseName: string;
  @IsOptional() @IsBoolean() tlsEnabled: boolean;
  @IsOptional() @IsObject() tags: Record<string, string>;
  @IsOptional() @IsNumber() @Min(5) @Max(300) collectionIntervalSeconds: number;
  @IsOptional() @IsBoolean() queryAnalyticsEnabled: boolean;
  @IsOptional() @IsBoolean() schemaMonitoringEnabled: boolean;
  @IsOptional() @IsArray() @IsString({ each: true }) includeDatabases: string[];
  @IsOptional() @IsArray() @IsString({ each: true }) excludeDatabases: string[];
}
