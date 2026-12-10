/**
 * Sentry transaction event → OTLP-ish span skeletons (spec §14.3). The root span
 * comes from `contexts.trace` + the event's start/end; child spans from
 * `event.spans[]`. Timestamps are Sentry float seconds → unix nanos. Pure.
 */
export interface SpanSkeleton {
  traceId: string;
  spanId: string;
  parentSpanId: string;
  name: string;
  startUnixNano: number;
  endUnixNano: number;
}

function toNano(sec: unknown): number {
  const n = Number(sec ?? 0);
  return Number.isFinite(n) ? Math.round(n * 1e9) : 0;
}

export function sentryTransactionToSpans(txn: Record<string, any>): SpanSkeleton[] {
  const trace = txn?.contexts?.trace ?? {};
  const traceId = String(trace?.trace_id ?? "");
  const rootSpanId = String(trace?.span_id ?? "");

  const spans: SpanSkeleton[] = [
    {
      traceId,
      spanId: rootSpanId,
      parentSpanId: String(trace?.parent_span_id ?? ""),
      name: String(txn?.transaction ?? trace?.op ?? ""),
      startUnixNano: toNano(txn?.start_timestamp),
      endUnixNano: toNano(txn?.timestamp),
    },
  ];

  for (const s of txn?.spans ?? []) {
    spans.push({
      traceId: String(s?.trace_id ?? traceId),
      spanId: String(s?.span_id ?? ""),
      parentSpanId: String(s?.parent_span_id ?? rootSpanId),
      name: String(s?.description ?? s?.op ?? ""),
      startUnixNano: toNano(s?.start_timestamp),
      endUnixNano: toNano(s?.timestamp),
    });
  }

  return spans;
}
