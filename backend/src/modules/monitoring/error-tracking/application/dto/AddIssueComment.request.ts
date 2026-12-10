import { ApiProperty } from "@nestjs/swagger";
import { IsString, MaxLength, MinLength } from "class-validator";

/** Body for POST /errors/issues/{id}/comments (spec §11.1). */
export class AddIssueCommentRequestDto {
  @ApiProperty({ description: "Comment body" })
  @IsString()
  @MinLength(1)
  @MaxLength(10000)
  body: string;
}
