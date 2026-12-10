import {
  canTransition,
  assertTransition,
  isTerminal,
  isFailure,
  TERMINAL_STATUSES,
  FAILURE_STATUSES,
} from "../DeploymentStatus";
import { DomainError } from "@/shared/errors/DomainError";
import {
  isDeploymentProvider,
  isDeploymentStatus,
  DEPLOYMENT_STATUSES,
} from "../types";

describe("DeploymentStatus — transitions", () => {
  it("allows the documented forward edges", () => {
    expect(canTransition("queued", "running")).toBe(true);
    expect(canTransition("queued", "success")).toBe(true);
    expect(canTransition("running", "success")).toBe(true);
    expect(canTransition("running", "failed")).toBe(true);
  });

  it("allows rollback and retry edges", () => {
    expect(canTransition("success", "rolled_back")).toBe(true);
    expect(canTransition("failed", "running")).toBe(true); // retry
    expect(canTransition("rolled_back", "running")).toBe(true); // redeploy
  });

  it("rejects illegal edges", () => {
    expect(canTransition("success", "running")).toBe(false);
    expect(canTransition("success", "failed")).toBe(false);
    expect(canTransition("rolled_back", "failed")).toBe(false);
  });

  it("treats same-status as NOT a transition (caller handles idempotency)", () => {
    for (const s of DEPLOYMENT_STATUSES) {
      expect(canTransition(s, s)).toBe(false);
    }
  });

  it("assertTransition throws a DomainError on an illegal edge", () => {
    expect(() => assertTransition("success", "running")).toThrow(DomainError);
    try {
      assertTransition("success", "running");
    } catch (e) {
      expect((e as DomainError).message).toContain("success -> running");
      expect((e as { errorCode?: string }).errorCode).toBe(
        "DEPLOYMENT_INVALID_TRANSITION",
      );
    }
  });

  it("assertTransition is silent on a legal edge", () => {
    expect(() => assertTransition("queued", "running")).not.toThrow();
  });
});

describe("DeploymentStatus — classification", () => {
  it("terminal statuses are success/failed/rolled_back", () => {
    expect([...TERMINAL_STATUSES].sort()).toEqual(
      ["failed", "rolled_back", "success"].sort(),
    );
    expect(isTerminal("queued")).toBe(false);
    expect(isTerminal("running")).toBe(false);
    expect(isTerminal("success")).toBe(true);
  });

  it("failure statuses are failed/rolled_back (DORA change-fail)", () => {
    expect([...FAILURE_STATUSES].sort()).toEqual(
      ["failed", "rolled_back"].sort(),
    );
    expect(isFailure("success")).toBe(false);
    expect(isFailure("failed")).toBe(true);
    expect(isFailure("rolled_back")).toBe(true);
  });
});

describe("type guards", () => {
  it("isDeploymentProvider narrows known providers only", () => {
    expect(isDeploymentProvider("github")).toBe(true);
    expect(isDeploymentProvider("cli")).toBe(true);
    expect(isDeploymentProvider("heroku")).toBe(false);
    expect(isDeploymentProvider(42)).toBe(false);
  });

  it("isDeploymentStatus narrows known statuses only", () => {
    expect(isDeploymentStatus("success")).toBe(true);
    expect(isDeploymentStatus("done")).toBe(false);
    expect(isDeploymentStatus(null)).toBe(false);
  });
});
