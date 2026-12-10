import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsNotEmpty, IsOptional, IsString } from "class-validator";
import { ARTIFACT_KINDS } from "../../symbolication/artifactValidation";
import type { ArtifactKind } from "../../domain/repositories/IErrorArtifactRepository";

/** Body for POST /errors/releases/{version}/artifacts (spec §14.2). */
export class UploadArtifactRequestDto {
  @ApiProperty({ enum: ARTIFACT_KINDS, description: "Artifact kind" })
  @IsIn(ARTIFACT_KINDS as readonly string[])
  kind: ArtifactKind;

  @ApiProperty({ description: "Artifact file name (e.g. bundle.js.map)" })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ description: "Debug id (UUID) for debug-id matching" })
  @IsOptional()
  @IsString()
  debugId?: string | null;

  @ApiProperty({ description: "Base64-encoded artifact body (raw .map bytes)" })
  @IsString()
  @IsNotEmpty()
  content: string;
}
