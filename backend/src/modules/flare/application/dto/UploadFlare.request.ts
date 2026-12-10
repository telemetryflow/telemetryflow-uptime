import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, Matches, MaxLength } from "class-validator";

/**
 * Text fields of the `POST /api/v2/irm/flares` multipart body (the `flare` file
 * part is read via `@UploadedFile()`, not this DTO).
 *
 * SECURITY: this DTO deliberately omits organization/tenant — the org is resolved
 * server-side from the ingestion key, never the body (mass-assignment blocked by
 * the global whitelist ValidationPipe).
 */
export class UploadFlareRequestDto {
  @ApiProperty({
    description: "Lowercase hex SHA-256 of the archive bytes (verified server-side)",
  })
  @IsString()
  @Matches(/^[a-f0-9]{64}$/, {
    message: "sha256 must be a 64-character lowercase hex string",
  })
  sha256: string;

  @ApiProperty({ description: "Reporting agent host" })
  @IsString()
  @MaxLength(255)
  // Allow-list hostnames/FQDNs/IPv6-literals only: letters, digits, dot, hyphen,
  // underscore, colon, brackets. Blocks control chars, quotes, and markup so the
  // value is safe when later rendered in a dashboard or embedded in a header.
  @Matches(/^[A-Za-z0-9.\-_:[\]]{1,255}$/, {
    message:
      "hostname may only contain letters, digits, dot, hyphen, underscore, colon and brackets",
  })
  hostname: string;

  @ApiPropertyOptional({
    description: "Operator-supplied incident/case tag for IRM correlation (e.g. INC-4821)",
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  incident?: string;
}
