/**
 * Sentry session item → crash-free counters (spec §14.3, Phase 3 release health).
 * Minimal single-session mapping; aggregate session buckets are a follow-up. Pure.
 */
export interface SessionAggregate {
  release: string;
  status: string;
  errors: number;
  crashed: number;
  usersDelta: number;
}

export function sentrySessionToAggregate(session: Record<string, any>): SessionAggregate {
  const status = String(session?.status ?? "ok");
  const attrs = session?.attrs ?? {};
  return {
    release: String(attrs?.release ?? session?.release ?? ""),
    status,
    errors: Number(session?.errors ?? 0),
    crashed: status === "crashed" ? 1 : 0,
    // `did` is the distinct-user id; its presence contributes one distinct user.
    usersDelta: session?.did ? 1 : 0,
  };
}
