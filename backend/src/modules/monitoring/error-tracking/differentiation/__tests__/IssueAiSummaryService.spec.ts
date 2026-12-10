import { NotFoundException } from "@nestjs/common";
import { IssueAiSummaryService } from "../IssueAiSummaryService";
import { IErrorIssueRepository } from "../../domain/repositories/IErrorIssueRepository";
import { IErrorEventReadRepository } from "../../domain/repositories/IErrorEventReadRepository";
import { IAiSummaryPort } from "../IAiSummaryPort";

function makeService(opts: {
  issue: any | null;
  events?: any[];
  portOutput?: string;
}) {
  const applyStatePatch = jest.fn(async () => opts.issue);
  const findById = jest.fn(async () => opts.issue);
  const issues = { findById, applyStatePatch } as unknown as IErrorIssueRepository;

  const listIssueEvents = jest.fn(async () => opts.events ?? []);
  const events = { listIssueEvents } as unknown as IErrorEventReadRepository;

  const complete = jest.fn(async () => opts.portOutput ?? "generated summary");
  const ai = { complete } as unknown as IAiSummaryPort;

  const service = new IssueAiSummaryService(issues, events, ai);
  return { service, findById, applyStatePatch, listIssueEvents, complete };
}

describe("IssueAiSummaryService", () => {
  const tenant = "org-1";
  const issueId = "issue-1";

  it("returns the cached summary without calling the AI port", async () => {
    const { service, complete, applyStatePatch } = makeService({
      issue: { id: issueId, aiSummary: "cached text", updatedAt: new Date("2026-11-18T00:00:00Z") },
    });
    const res = await service.getOrGenerate(tenant, issueId);
    expect(res).toEqual({ summary: "cached text", generatedAt: "2026-11-18T00:00:00.000Z", cached: true });
    expect(complete).not.toHaveBeenCalled();
    expect(applyStatePatch).not.toHaveBeenCalled();
  });

  it("generates + persists when there is no cached summary", async () => {
    const { service, complete, applyStatePatch } = makeService({
      issue: { id: issueId, aiSummary: null, shortId: "CHK-1", title: "NPE", culprit: "c", level: "error" },
      events: [{ exception_type: "NPE", exception_message: "null", handled: false, release: "2.14.0", trace_id: "t", host: "h" }],
      portOutput: "fresh summary",
    });
    const res = await service.getOrGenerate(tenant, issueId);
    expect(complete).toHaveBeenCalledTimes(1);
    expect(applyStatePatch).toHaveBeenCalledWith(tenant, issueId, { aiSummary: "fresh summary" });
    expect(res.summary).toBe("fresh summary");
    expect(res.cached).toBe(false);
  });

  it("regenerates even when a cached summary exists", async () => {
    const { service, complete, applyStatePatch } = makeService({
      issue: { id: issueId, aiSummary: "old", shortId: "CHK-1" },
      portOutput: "new",
    });
    const res = await service.getOrGenerate(tenant, issueId, { regenerate: true });
    expect(complete).toHaveBeenCalledTimes(1);
    expect(applyStatePatch).toHaveBeenCalled();
    expect(res).toMatchObject({ summary: "new", cached: false });
  });

  it("throws when the issue does not exist", async () => {
    const { service } = makeService({ issue: null });
    await expect(service.getOrGenerate(tenant, issueId)).rejects.toBeInstanceOf(NotFoundException);
  });
});
