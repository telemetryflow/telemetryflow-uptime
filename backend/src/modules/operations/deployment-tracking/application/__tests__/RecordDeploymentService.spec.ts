import { EventBus } from "@nestjs/cqrs";
import { RecordDeploymentService } from "../services/RecordDeploymentService";
import {
  IDeploymentRepository,
  DeploymentUpsertResult,
} from "../../domain/repositories/IDeploymentRepository";
import { IDeploymentEventWriteRepository } from "../../domain/repositories/IDeploymentEventWriteRepository";
import { CanonicalDeploymentEvent } from "../../domain/types";
import {
  DeploymentRecordedEvent,
  DeploymentStatusChangedEvent,
  DeploymentSucceededEvent,
  DeploymentFailedEvent,
} from "../../domain/events";

function makeInput(
  over: Partial<CanonicalDeploymentEvent> = {},
): CanonicalDeploymentEvent {
  return {
    tenantId: "org-1",
    workspaceId: "org-1",
    projectId: "proj-1",
    provider: "cli",
    externalId: "run-1",
    service: "checkout",
    version: "2.6.0",
    environment: "production",
    status: "running",
    commitSha: "abc123",
    commitRef: "main",
    actorHash: "hash",
    url: "https://ci/run/1",
    startedAt: "2026-11-21T10:00:00.000Z",
    finishedAt: null,
    metadata: {},
    ...over,
  };
}

function build(upsertResult: DeploymentUpsertResult) {
  const upsert = jest.fn().mockResolvedValue(upsertResult);
  const deployments = {
    upsert,
    findById: jest.fn(),
    list: jest.fn(),
  } as unknown as IDeploymentRepository;

  const append = jest.fn().mockResolvedValue(undefined);
  const timeline = { append } as unknown as IDeploymentEventWriteRepository;

  const publish = jest.fn();
  const eventBus = { publish } as unknown as EventBus;

  const service = new RecordDeploymentService(deployments, timeline, eventBus);
  return { service, upsert, append, publish };
}

const published = (publish: jest.Mock) =>
  publish.mock.calls.map((c) => c[0].constructor);

describe("RecordDeploymentService", () => {
  it("new deployment (running): appends timeline + emits Recorded only", async () => {
    const { service, append, publish } = build({
      id: "dep-1",
      created: true,
      previousStatus: null,
      status: "running",
      statusChanged: true,
    });

    const res = await service.record(makeInput({ status: "running" }));

    expect(res).toMatchObject({ deploymentId: "dep-1", created: true, statusChanged: true });
    expect(append).toHaveBeenCalledTimes(1);
    expect(published(publish)).toEqual([DeploymentRecordedEvent]);
  });

  it("CLI one-shot success (create at success): emits Recorded + Succeeded", async () => {
    const { service, publish } = build({
      id: "dep-2",
      created: true,
      previousStatus: null,
      status: "success",
      statusChanged: true,
    });

    await service.record(
      makeInput({ status: "success", finishedAt: "2026-11-21T10:05:00.000Z" }),
    );

    expect(published(publish)).toEqual([
      DeploymentRecordedEvent,
      DeploymentSucceededEvent,
    ]);
  });

  it("transition running→success: emits StatusChanged + Succeeded (not Recorded)", async () => {
    const { service, publish } = build({
      id: "dep-3",
      created: false,
      previousStatus: "running",
      status: "success",
      statusChanged: true,
    });

    await service.record(makeInput({ status: "success" }));

    expect(published(publish)).toEqual([
      DeploymentStatusChangedEvent,
      DeploymentSucceededEvent,
    ]);
  });

  it("transition running→failed: emits StatusChanged + Failed", async () => {
    const { service, publish } = build({
      id: "dep-4",
      created: false,
      previousStatus: "running",
      status: "failed",
      statusChanged: true,
    });

    await service.record(makeInput({ status: "failed" }));

    expect(published(publish)).toEqual([
      DeploymentStatusChangedEvent,
      DeploymentFailedEvent,
    ]);
  });

  it("idempotent same-status replay: no timeline append, no events", async () => {
    const { service, append, publish } = build({
      id: "dep-5",
      created: false,
      previousStatus: "running",
      status: "running",
      statusChanged: false,
    });

    const res = await service.record(makeInput({ status: "running" }));

    expect(res.statusChanged).toBe(false);
    expect(append).not.toHaveBeenCalled();
    expect(publish).not.toHaveBeenCalled();
  });

  it("timeline append failure is swallowed (state recorded, events still emit)", async () => {
    const { service, append, publish } = build({
      id: "dep-6",
      created: true,
      previousStatus: null,
      status: "running",
      statusChanged: true,
    });
    (append as jest.Mock).mockRejectedValueOnce(new Error("clickhouse down"));

    await expect(service.record(makeInput())).resolves.toMatchObject({
      deploymentId: "dep-6",
    });
    expect(published(publish)).toEqual([DeploymentRecordedEvent]);
  });
});
