import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Min,
} from "class-validator";
import { IssueState } from "../../infrastructure/persistence/entities";

/** Body for PATCH /errors/issues/{id} (spec §11.1). */
export class UpdateIssueRequestDto {
  @ApiPropertyOptional({ enum: IssueState })
  @IsOptional()
  @IsEnum(IssueState)
  state?: IssueState;

  @ApiPropertyOptional({ description: "Assignee user id (null to unassign)" })
  @IsOptional()
  @IsUUID()
  assigneeId?: string | null;

  @ApiPropertyOptional({ description: "Assignee team id (null to unassign)" })
  @IsOptional()
  @IsUUID()
  assigneeTeamId?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  priority?: string;

  @ApiPropertyOptional({ description: "ISO 8601; ignore until this time" })
  @IsOptional()
  @IsString()
  ignoreUntil?: string | null;

  @ApiPropertyOptional({ description: "Ignore until this many new events" })
  @IsOptional()
  @IsInt()
  @Min(1)
  ignoreUntilCount?: number | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  resolvedInRelease?: string | null;
}
