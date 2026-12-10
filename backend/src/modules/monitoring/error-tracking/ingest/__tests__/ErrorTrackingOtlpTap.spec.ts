import {
  collectExceptionInputsFromSpans,
  collectExceptionInputsFromLogs,
  ErrorTrackingOtlpTap,
} from "../ErrorTrackingOtlpTap";
import { IErrorProjectRepository } from "../../domain/repositories/IErrorProjectRepository";
import { ErrorIngestService } from "../ErrorIngestService";

const kv = (key: string, v: string) => ({ key, value: { stringValue: v } });

const resourceSpans = [
  {
    resource: {
      attributes: [
        kv("service.name", "checkout"),
        kv("deployment.environment", "production"),
      ],
    },
    scopeSpans: [
      {
        spans: [
          {
            name: "POST /checkout",
            traceId: "a".repeat(32),
            spanId: "b".repeat(16),
            events: [
              { name: "other", attributes: [] },
              {
                name: "exception",
                timeUnixNano: "1700000000000000000",
                attributes: [
                  kv("exception.type", "TypeError"),
                  kv("exception.message", "boom"),
                  kv("exception.stacktrace", "    at f (/app/a.js:1:2)"),
                ],
              },
            ],
          },
          { name: "noop", events: [] },
        ],
      },
    ],
  },
];

const resourceLogs = [
  {
    resource: { attributes: [kv("service.name", "worker")] },
    scopeLogs: [
      {
        scope: { name: "job.run" },
        logRecords: [
          { severityNumber: 9, body: { stringValue: "info line" }, attributes: [] },
          {
            severityNumber: 17,
            timeUnixNano: "1700000000000000000",
            body: { stringValue: "connection reset" },
            traceId: "c".repeat(32),
            attributes: [kv("exception.type", "IOError")],
          },
        ],
      },
    ],
  },
];

describe("collectExceptionInputsFromSpans", () => {
  it("extracts only exception events with resource + span context", () => {
    const inputs = collectExceptionInputsFromSpans(resourceSpans);
    expect(inputs).toHaveLength(1);
    expect(inputs[0].attributes["exception.type"]).toBe("TypeError");
    expect(inputs[0].resource["service.name"]).toBe("checkout");
    expect(inputs[0].traceId).toBe("a".repeat(32));
    expect(inputs[0].transaction).toBe("POST /checkout");
  });

  it("returns [] for non-array / empty", () => {
    expect(collectExceptionInputsFromSpans(undefined as never)).toEqual([]);
    expect(collectExceptionInputsFromSpans([])).toEqual([]);
  });
});

describe("collectExceptionInputsFromLogs", () => {
  it("keeps ERROR+ severity and drops below-ERROR", () => {
    const inputs = collectExceptionInputsFromLogs(resourceLogs);
    expect(inputs).toHaveLength(1);
    expect(inputs[0].severityNumber).toBe(17);
    expect(inputs[0].body).toBe("connection reset");
    expect(inputs[0].resource["service.name"]).toBe("worker");
  });
});

describe("ErrorTrackingOtlpTap.dispatch", () => {
  it("resolves the project per service+env and calls ingestOtlp with context", async () => {
    const findOrCreate = jest
      .fn()
      .mockResolvedValue({
        id: "proj-1",
        tenantId: "org-1",
        workspaceId: "org-1",
        service: "checkout",
        environment: "production",
      });
    const ingestOtlp = jest.fn().mockResolvedValue({ accepted: 1 });

    const projects = {
      findOrCreateByServiceEnv: findOrCreate,
      findByPublicKey: jest.fn(),
      findById: jest.fn(),
    } as unknown as IErrorProjectRepository;
    const ingest = { ingestOtlp } as unknown as ErrorIngestService;

    const tap = new ErrorTrackingOtlpTap(projects, ingest);
    const accepted = await tap.tapTraces(resourceSpans, "org-1");

    expect(findOrCreate).toHaveBeenCalledWith("org-1", "checkout", "production");
    expect(ingestOtlp).toHaveBeenCalledTimes(1);
    expect(ingestOtlp.mock.calls[0][1]).toMatchObject({
      tenantId: "org-1",
      projectId: "proj-1",
    });
    expect(accepted).toBe(1);
  });

  it("never throws when the project resolver fails (failure-isolated)", async () => {
    const projects = {
      findOrCreateByServiceEnv: jest.fn().mockRejectedValue(new Error("db down")),
      findByPublicKey: jest.fn(),
      findById: jest.fn(),
    } as unknown as IErrorProjectRepository;
    const ingest = { ingestOtlp: jest.fn() } as unknown as ErrorIngestService;

    const tap = new ErrorTrackingOtlpTap(projects, ingest);
    await expect(tap.tapTraces(resourceSpans, "org-1")).resolves.toBe(0);
  });
});
