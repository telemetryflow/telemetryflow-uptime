/**
 * Bedrock Mantle Adapter
 *
 * Amazon Bedrock exposes an OpenAI-compatible API ("Project Mantle") at a
 * regional endpoint: https://bedrock-mantle.<region>.api.aws/v1, authenticated
 * with a standard Amazon Bedrock API key passed as a bearer token — exactly the
 * OpenAI wire contract. This adapter therefore reuses the OpenAI-compatible path
 * (chat / chatStream / validateApiKey via the models endpoint) and adds only:
 *   - a region-aware default base URL (env BEDROCK_MANTLE_REGION, default us-east-1)
 *   - its own providerType identifier ("bedrock-mantle")
 *
 * Chat Completions API is used (stateless, ZDR-compatible, all Bedrock models),
 * not the Responses API — TFO already owns conversation history.
 */

import { Injectable } from "@nestjs/common";
import { OpenAIAdapter } from "./OpenAIAdapter";
import { bedrockMantleBaseUrl } from "../../domain/value-objects/ProviderType";

@Injectable()
export class BedrockMantleAdapter extends OpenAIAdapter {
  readonly providerType = "bedrock-mantle";

  constructor() {
    super();
    // Default to the region-aware Mantle endpoint; the factory overrides this
    // via setBaseUrl() when a provider row carries an explicit base_url.
    this.setBaseUrl(bedrockMantleBaseUrl());
  }

  /** Region-aware default endpoint (env BEDROCK_MANTLE_REGION, default us-east-1). */
  static getDefaultBaseUrl(): string {
    return bedrockMantleBaseUrl();
  }
}
