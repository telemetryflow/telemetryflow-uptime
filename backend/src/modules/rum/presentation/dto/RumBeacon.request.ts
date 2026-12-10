import { IsArray, IsOptional } from 'class-validator';

/**
 * RumBeaconRequest — the browser-shipped OTLP/JSON envelope accepted at the RUM
 * ingestion edge (Wave 3).
 *
 * The browser is UNTRUSTED. Only the OTLP top-level shape is validated here
 * (`resourceSpans` / `resourceMetrics` must be arrays when present); the nested
 * OTLP payload is normalized + hard-capped downstream by the normalizer. The
 * global `ValidationPipe` (`whitelist: true`) strips any other top-level property,
 * blocking mass-assignment — critically, a client-supplied `organizationId` can
 * never reach a handler because the org is always derived from the RUM app
 * resolved by the public key, never from the body.
 */
export class RumBeaconRequest {
  /** OTLP/JSON trace export: [{ resource, scopeSpans: [...] }] */
  @IsOptional()
  @IsArray()
  resourceSpans?: unknown[];

  /** OTLP/JSON metrics export: [{ resource, scopeMetrics: [...] }] */
  @IsOptional()
  @IsArray()
  resourceMetrics?: unknown[];
}
