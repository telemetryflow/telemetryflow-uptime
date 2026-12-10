import { QueryFailedError } from "typeorm";
import { PostmortemService } from "../Postmortem.service";

/**
 * Regression coverage for the auto-draft race:
 * concurrent AlertResolved deliveries for the SAME incident can both pass the
 * findByIncidentId guard, then both INSERT — the loser violates the partial
 * unique index UQ_postmortems_incident. That must be swallowed as a benign,
 * idempotent outcome (null, no ERROR log, no duplicate notification), while a
 * genuine save failure still reaches the fire-and-forget error log.
 */

// A mock AlertInstance covering every getter autoDraftOnResolve touches up to
// (and including) buildDetectionSummary / buildTimeline.
function makeInstance(overrides: Record<string, unknown> = {}) {
  const now = Date.now();
  const base: Record<string, unknown> = {
    getId: () => "incident-1",
    getOrganizationId: () => "org-1",
    getAlertRuleId: () => "rule-1",
    getResolvedAt: () => new Date(now),
    getEndsAt: () => new Date(now),
    getStartsAt: () => new Date(now - 60 * 60 * 1000), // fired 1h ago → above threshold
    getTitle: () => "Host High CPU Load",
    getFingerprint: () => "fp-1",
    getDescription: () => "CPU usage above threshold",
    getImpactedResources: () => ["host-a"],
    getResolution: () => "auto-resolved",
    getSeverity: () => "critical",
    getCurrentValue: () => 95,
    getThreshold: () => 80,
    getQuery: () => "cpu.usage",
    getSnapshotUrl: () => undefined,
    getValueHistory: () => [],
    getAcknowledgedAt: () => undefined,
    getAcknowledgedBy: () => undefined,
    getAcknowledgeComment: () => undefined,
    getResolvedBy: () => "system",
    ...overrides,
  };
  return base as never;
}

function makeService(saveImpl: () => Promise<void>) {
  const postmortemRepository = {
    findByIncidentId: jest.fn().mockResolvedValue(null),
    findByIncidentIds: jest.fn().mockResolvedValue([]),
    save: jest.fn().mockImplementation(saveImpl),
    findById: jest.fn(),
    findByOrganization: jest.fn(),
    delete: jest.fn(),
  };
  const rcaRepository = { findByIncidentId: jest.fn().mockResolvedValue(null) };
  const alertInstanceRepository = {
    findById: jest.fn().mockResolvedValue(makeInstance()),
    findSiblingsByFingerprint: jest.fn().mockResolvedValue([]),
  };
  const notificationService = {
    notifyDraftCreated: jest.fn().mockResolvedValue(undefined),
  };
  const dataSource = { query: jest.fn().mockResolvedValue([{ id: "user-1" }]) };
  const config = { get: jest.fn().mockReturnValue(undefined) };

  const service = new PostmortemService(
    postmortemRepository as never,
    rcaRepository as never,
    alertInstanceRepository as never,
    notificationService as never,
    dataSource as never,
    config as never,
  );
  return { service, postmortemRepository, notificationService };
}

function pgUniqueViolation(constraint?: string): QueryFailedError {
  const driver = new Error(
    'duplicate key value violates unique constraint "UQ_postmortems_incident"',
  ) as Error & { code?: string; constraint?: string };
  driver.code = "23505";
  if (constraint) driver.constraint = constraint;
  return new QueryFailedError("INSERT INTO postmortems ...", [], driver);
}

describe("PostmortemService.autoDraftOnResolve — duplicate-insert race", () => {
  it("returns null without an ERROR log or notification when the insert hits UQ_postmortems_incident", async () => {
    const { service, notificationService } = makeService(() =>
      Promise.reject(pgUniqueViolation("UQ_postmortems_incident")),
    );
    const errorSpy = jest
      .spyOn((service as unknown as { logger: { error: () => void } }).logger, "error")
      .mockImplementation(() => undefined);

    const result = await service.autoDraftOnResolve("incident-1", "org-1");

    expect(result).toBeNull();
    expect(errorSpy).not.toHaveBeenCalled();
    expect(notificationService.notifyDraftCreated).not.toHaveBeenCalled();
  });

  it("swallows the 23505 even when the driver omits the constraint name", async () => {
    const { service } = makeService(() => Promise.reject(pgUniqueViolation()));
    const errorSpy = jest
      .spyOn((service as unknown as { logger: { error: () => void } }).logger, "error")
      .mockImplementation(() => undefined);

    const result = await service.autoDraftOnResolve("incident-1", "org-1");

    expect(result).toBeNull();
    expect(errorSpy).not.toHaveBeenCalled();
  });

  it("drafts and notifies on the happy path", async () => {
    const { service, postmortemRepository, notificationService } = makeService(
      () => Promise.resolve(),
    );

    const result = await service.autoDraftOnResolve("incident-1", "org-1");

    expect(result).not.toBeNull();
    expect(postmortemRepository.save).toHaveBeenCalledTimes(1);
    expect(notificationService.notifyDraftCreated).toHaveBeenCalledTimes(1);
  });

  it("routes a non-unique save failure to the fire-and-forget error log (still returns null)", async () => {
    const { service, notificationService } = makeService(() =>
      Promise.reject(new Error("connection reset")),
    );
    const errorSpy = jest
      .spyOn((service as unknown as { logger: { error: () => void } }).logger, "error")
      .mockImplementation(() => undefined);

    const result = await service.autoDraftOnResolve("incident-1", "org-1");

    expect(result).toBeNull();
    expect(errorSpy).toHaveBeenCalledTimes(1);
    expect(notificationService.notifyDraftCreated).not.toHaveBeenCalled();
  });
});
