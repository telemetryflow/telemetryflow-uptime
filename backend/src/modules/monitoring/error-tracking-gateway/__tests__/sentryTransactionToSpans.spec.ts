import { sentryTransactionToSpans } from "../translators/sentryTransactionToSpans";

describe("sentryTransactionToSpans", () => {
  it("maps a transaction with two child spans into root + children", () => {
    const txn = {
      transaction: "GET /checkout",
      start_timestamp: 1_700_000_000.0,
      timestamp: 1_700_000_001.5,
      contexts: { trace: { trace_id: "t".repeat(32), span_id: "root1234", parent_span_id: "" } },
      spans: [
        { span_id: "child001", parent_span_id: "root1234", op: "db", description: "SELECT 1", start_timestamp: 1_700_000_000.1, timestamp: 1_700_000_000.4 },
        { span_id: "child002", op: "http", description: "GET api", start_timestamp: 1_700_000_000.5, timestamp: 1_700_000_001.0 },
      ],
    };

    const spans = sentryTransactionToSpans(txn);
    expect(spans).toHaveLength(3);

    expect(spans[0]).toMatchObject({ spanId: "root1234", name: "GET /checkout" });
    expect(spans[0].startUnixNano).toBe(1_700_000_000_000_000_000);
    expect(spans[0].endUnixNano).toBe(1_700_000_001_500_000_000);

    expect(spans[1]).toMatchObject({ spanId: "child001", parentSpanId: "root1234", name: "SELECT 1" });
    // child002 has no explicit parent → defaults to the root span id
    expect(spans[2]).toMatchObject({ spanId: "child002", parentSpanId: "root1234", name: "GET api" });
  });
});
