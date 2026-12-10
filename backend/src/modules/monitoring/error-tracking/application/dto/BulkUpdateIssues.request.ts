import { ApiProperty } from "@nestjs/swagger";
import { ArrayMaxSize, ArrayMinSize, IsArray, IsUUID, ValidateNested } from "class-validator";
import { Type } from "class-transformer";
import { UpdateIssueRequestDto } from "./UpdateIssue.request";

/** Body for PATCH /errors/issues bulk update, max 1,000 ids (spec §11.1). */
export class BulkUpdateIssuesRequestDto {
  @ApiProperty({ isArray: true, type: String, description: "Issue ids (max 1,000)" })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(1000)
  @IsUUID("all", { each: true })
  ids: string[];

  @ApiProperty({ type: UpdateIssueRequestDto })
  @ValidateNested()
  @Type(() => UpdateIssueRequestDto)
  changes: UpdateIssueRequestDto;
}
