import { ApiProperty } from "@nestjs/swagger";
import { ArrayMinSize, IsArray, IsString } from "class-validator";

/** Body for POST /errors/issues/{id}/unmerge (spec §11.1). */
export class UnmergeIssueRequestDto {
  @ApiProperty({
    isArray: true,
    type: String,
    description: "Fingerprints (40 hex chars) to move onto a new issue",
  })
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  fingerprints: string[];
}
