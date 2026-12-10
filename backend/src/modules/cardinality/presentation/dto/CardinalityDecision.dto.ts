import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsDateString,
  IsUUID,
  IsBoolean,
} from "class-validator";

/**
 * Body for approve/reject of a tier recommendation (Wave 4). The tier move and
 * cost are re-derived server-side from (table,column) — the client only names
 * the column, never the target tier or cost.
 */
export class CardinalityDecisionDto {
  @ApiProperty({ description: "Signal table name" })
  @IsString()
  @IsNotEmpty()
  tableName!: string;

  @ApiProperty({ description: "Column name" })
  @IsString()
  @IsNotEmpty()
  columnName!: string;

  @ApiPropertyOptional({ description: "Window start (ISO 8601)" })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ description: "Window end (ISO 8601)" })
  @IsOptional()
  @IsDateString()
  to?: string;
}

/**
 * Body for applying an APPROVED tier change via the guarded DDL executor
 * (Wave 5). The client only names the approved change id; the tier move, cost,
 * and target table/column are read server-side from the audited row. `dryRun`
 * (or the executor feature flag being off) returns the plan without any DDL.
 */
export class ApplyCardinalityChangeDto {
  @ApiProperty({ description: "cardinality_changes row id (must be approved & pending)" })
  @IsUUID()
  @IsNotEmpty()
  changeId!: string;

  @ApiPropertyOptional({
    description: "Force a plan-only dry run even when the executor flag is on",
  })
  @IsOptional()
  @IsBoolean()
  dryRun?: boolean;
}
