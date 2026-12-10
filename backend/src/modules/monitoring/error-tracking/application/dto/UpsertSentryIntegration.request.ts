import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsBoolean,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
} from "class-validator";

/** Body for PUT /errors/integrations/sentry (spec §14.2). */
export class UpsertSentryIntegrationRequestDto {
  @ApiPropertyOptional({ description: "Sentry organization slug" })
  @IsOptional()
  @IsString()
  sentryOrgSlug?: string | null;

  @ApiPropertyOptional({ description: "Sentry base URL (self-hosted or SaaS)" })
  @IsOptional()
  @IsUrl({ require_tld: false })
  sentryBaseUrl?: string | null;

  @ApiPropertyOptional({
    description:
      "Webhook signing secret. Omit to keep the existing (or auto-generated) secret.",
  })
  @IsOptional()
  @IsString()
  webhookSecret?: string | null;

  @ApiPropertyOptional({
    type: Object,
    description: "Map of Sentry project slug -> TFO error_projects.id",
  })
  @IsOptional()
  @IsObject()
  projectMap?: Record<string, string>;

  @ApiPropertyOptional({ description: "Enable inbound webhook processing" })
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;
}
