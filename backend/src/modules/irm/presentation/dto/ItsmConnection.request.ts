import {
  IsBoolean,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  MinLength,
} from "class-validator";

const PROVIDERS = ["servicenow", "jira"] as const;
const DIRECTIONS = ["outbound", "inbound", "bidirectional"] as const;

export class CreateItsmConnectionRequest {
  @IsIn(PROVIDERS as unknown as string[])
  provider: string;

  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name: string;

  @IsUrl({ require_protocol: true, protocols: ["https"] })
  @MaxLength(1024)
  baseUrl: string;

  /**
   * Provider credentials — never persisted in plaintext (encrypted server-side).
   * Kept as a generic object to avoid breaking the encryption flow; per-provider
   * typed credential DTOs (servicenow/jira) are a tracked follow-up.
   */
  @IsObject()
  credentials: Record<string, string>;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  projectKey?: string;

  @IsOptional()
  @IsString()
  @MinLength(16)
  @MaxLength(256)
  webhookSecret?: string;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsIn(DIRECTIONS as unknown as string[])
  syncDirection?: string;

  // Generic object by design; a typed metadata DTO is a tracked follow-up.
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class UpdateItsmConnectionRequest {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true, protocols: ["https"] })
  @MaxLength(1024)
  baseUrl?: string;

  @IsOptional()
  @IsObject()
  credentials?: Record<string, string>;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  projectKey?: string | null;

  @IsOptional()
  @IsString()
  @MinLength(16)
  @MaxLength(256)
  webhookSecret?: string | null;

  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsIn(DIRECTIONS as unknown as string[])
  syncDirection?: string;

  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}

export class ItsmInboundWebhookRequest {
  @IsString()
  @MaxLength(256)
  externalTicketId: string;

  @IsString()
  @MaxLength(64)
  state: string;
}
