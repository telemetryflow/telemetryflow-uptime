import {
  attributesToMap,
  severityToLevel,
  extractException,
  OtlpExceptionInput,
} from "../exceptionExtractor";

describe("attributesToMap", () => {
  it("flattens OTLP KeyValue[] of each AnyValue kind", () => {
    const map = attributesToMap([
      { key: "service.name", value: { stringValue: "api" } },
      { key: "http.status", value: { intValue: 500 } },
      { key: "ratio", value: { doubleValue: 0.5 } },
      { key: "exception.escaped", value: { boolValue: true } },
      { key: "bad", value: null },
    ]);
    expect(map).toEqual({
      "service.name": "api",
      "http.status": 500,
      ratio: 0.5,
      "exception.escaped": true,
    });
  });

  it("returns {} for non-array input", () => {
    expect(attributesToMap(undefined)).toEqual({});
    expect(attributesToMap("nope")).toEqual({});
  });
});

describe("severityToLevel", () => {
  it("maps OTLP severityNumber ranges to levels", () => {
    expect(severityToLevel(undefined)).toBe("error");
    expect(severityToLevel(5)).toBe("debug");
    expect(severityToLevel(9)).toBe("info");
    expect(severityToLevel(13)).toBe("warning");
    expect(severityToLevel(17)).toBe("error");
    expect(severityToLevel(21)).toBe("fatal");
  });
});

describe("extractException (spec §5.1/§5.2)", () => {
  const base: OtlpExceptionInput = {
    attributes: {
      "exception.type": "TypeError",
      "exception.message": "cannot read 'x' of undefined",
      "exception.stacktrace": "    at submit (/app/a.js:1:2)",
      "exception.escaped": true,
      "enduser.id": "user-123",
      "http.method": "POST",
    },
    resource: {
      "service.name": "checkout",
      "deployment.environment": "production",
      "service.version": "1.4.2",
      "telemetry.sdk.language": "nodejs",
      "telemetry.sdk.name": "opentelemetry",
      "host.name": "pod-a",
      "k8s.namespace.name": "shop",
      "k8s.pod.name": "checkout-abc",
    },
    traceId: "a".repeat(32),
    spanId: "b".repeat(16),
    transaction: "POST /checkout",
    timestamp: "2026-11-21T00:00:00.000Z",
  };

  it("extracts a RawException from a span exception event", () => {
    const raw = extractException(base)!;
    expect(raw).toMatchObject({
      type: "TypeError",
      message: "cannot read 'x' of undefined",
      language: "javascript", // nodejs normalized
      handled: false, // exception.escaped=true → unhandled
      level: "error",
      service: "checkout",
      environment: "production",
      release: "1.4.2",
      transaction: "POST /checkout",
      userIdentifier: "user-123",
      host: "pod-a",
      k8sNamespace: "shop",
      k8sPod: "checkout-abc",
      sdkName: "opentelemetry",
    });
    // non-exception/non-sdk attributes become tags
    expect(raw.tags["http.method"]).toBe("POST");
    expect(raw.tags["exception.type"]).toBeUndefined();
  });

  it("defaults handled=false when exception.escaped is absent", () => {
    const raw = extractException({
      ...base,
      attributes: { ...base.attributes, "exception.escaped": undefined as never },
    })!;
    // escaped undefined → handled=false per extractor contract
    expect(raw.handled).toBe(false);
  });

  it("extracts from an ERROR-level log with a body and no exception attrs", () => {
    const raw = extractException({
      attributes: {},
      resource: { "service.name": "worker", "telemetry.sdk.language": "python" },
      traceId: "",
      spanId: "",
      transaction: "job.run",
      timestamp: "2026-11-21T00:00:00.000Z",
      severityNumber: 17,
      body: "connection reset by peer",
    })!;
    expect(raw).toMatchObject({
      type: "LogError",
      message: "connection reset by peer",
      level: "error",
      language: "python",
    });
  });

  it("returns null for telemetry with no exception signal", () => {
    expect(
      extractException({
        attributes: { "http.method": "GET" },
        resource: {},
        traceId: "",
        spanId: "",
        transaction: "GET /health",
        timestamp: "2026-11-21T00:00:00.000Z",
        severityNumber: 9, // INFO
      }),
    ).toBeNull();
  });
});
