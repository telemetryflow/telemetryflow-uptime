import { ApiProperty } from "@nestjs/swagger";
import { ArrayMinSize, IsArray, IsUUID } from "class-validator";

/** Body for POST /errors/issues/merge (spec §11.1). */
export class MergeIssuesRequestDto {
  @ApiProperty({ description: "Target issue that keeps its identity" })
  @IsUUID()
  targetId: string;

  @ApiProperty({ isArray: true, type: String, description: "Issues merged into the target" })
  @IsArray()
  @ArrayMinSize(1)
  @IsUUID("all", { each: true })
  sourceIds: string[];
}
