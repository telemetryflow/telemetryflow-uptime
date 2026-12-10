/**
 * modelProvider — infer the LLM provider TYPE key from a model id / name.
 *
 * Used by any datatable whose rows carry a model id but no explicit provider
 * field (AI-Obs anomalies/findings/traces, RCA "LLM that produced it", …) so the
 * global TfoModelLabel badge can still show the official provider icon + color.
 * Prefix match (first match wins); returns "" when nothing matches, in which case
 * TfoModelLabel falls back to the generic ML icon. Returned keys MUST exist in
 * PROVIDER_TYPES (src/types/llm.ts).
 */
const MODEL_PREFIX_PROVIDER: ReadonlyArray<[RegExp, string]> = [
  [/^(claude|anthropic)/i, "anthropic"],
  [/^(gpt|o[0-9]|text-|davinci|chatgpt|openai)/i, "openai"],
  [/^(gemini|google|palm|bison)/i, "google"],
  [/^deepseek/i, "deepseek"],
  [/^(qwen|qwq)/i, "qwen"],
  [/^kimi/i, "kimi"],
  [/^mimo/i, "mimo"],
  [/^mistral/i, "mistral"],
  [/^grok/i, "grok"],
  [/^groq/i, "groq"],
  [/^(perplexity|sonar)/i, "perplexity"],
  [/^(zhipu|glm)/i, "zhipu"],
  [/^nvidia/i, "nvidia"],
];

export function providerFromModel(model: string | null | undefined): string {
  const m = String(model || "").trim();
  if (!m) return "";
  for (const [re, provider] of MODEL_PREFIX_PROVIDER) {
    if (re.test(m)) return provider;
  }
  return "";
}
