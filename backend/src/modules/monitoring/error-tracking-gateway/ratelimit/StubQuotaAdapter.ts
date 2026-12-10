import { Injectable } from "@nestjs/common";
import { IQuotaPort, QuotaDecision } from "./IQuotaPort";

/**
 * Stub quota adapter — never limits. The real adapter checks a per-tenant
 * counter store and returns a retry-after when a quota is exceeded. Enforcement
 * store is deferred.
 */
@Injectable()
export class StubQuotaAdapter implements IQuotaPort {
  async check(): Promise<QuotaDecision> {
    return { limited: false, retryAfter: 0 };
  }
}
