/**
 * Quota port — decides whether a project is currently rate-limited. The real
 * implementation keeps a per-tenant counter store (Redis); the module binds a
 * stub that never limits. Enforcement store is deferred.
 */
export const QUOTA_PORT = "QUOTA_PORT";

export interface QuotaDecision {
  limited: boolean;
  retryAfter: number;
}

export interface IQuotaPort {
  check(project: { tenantId: string }): Promise<QuotaDecision>;
}
