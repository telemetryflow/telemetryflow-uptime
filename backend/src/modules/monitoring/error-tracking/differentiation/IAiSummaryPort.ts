/**
 * AI summary port (spec §14.4, Phase 4).
 *
 * Abstracts the LLM that turns an RCA prompt into a root-cause summary. The
 * module binds this port to LlmAiSummaryAdapter (resolves the org's BYO-LLM
 * provider) which degrades to StubAiSummaryAdapter (offline, deterministic)
 * whenever no provider is configured or the call fails.
 */
export const AI_SUMMARY_PORT = "AI_SUMMARY_PORT";

/** Tenant context so a BYO-LLM adapter can resolve the org's provider + key. */
export interface AiSummaryContext {
  tenantId: string;
}

export interface IAiSummaryPort {
  /** Complete the given prompt into a short root-cause summary. */
  complete(prompt: string, context: AiSummaryContext): Promise<string>;
}
