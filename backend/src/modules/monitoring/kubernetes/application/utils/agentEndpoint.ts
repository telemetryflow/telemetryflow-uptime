import { assertTenantTargetSyntax } from "@/shared/tenant-target-guard";

/**
 * The agent endpoint is reported by the agent and later fetched by the platform,
 * so only a bare http(s) origin is accepted: a path, query or fragment would let
 * the reporter choose which URL the proxy requests. In-cluster and private
 * addresses are legitimate. DNS is re-checked at request time by the proxy.
 *
 * @returns the normalized origin
 * @throws Error when the value must not be stored or fetched
 */
export function normalizeAgentEndpoint(raw: string): string {
  const url = new URL(raw);
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Agent endpoint must use http or https");
  }
  if (url.username || url.password || url.pathname !== "/" || /[?#]/.test(raw)) {
    throw new Error("Agent endpoint must be a bare origin (scheme://host:port)");
  }
  assertTenantTargetSyntax(url.hostname);
  return url.origin;
}
