import { DomainError } from "@/shared/errors/DomainError";
import { DeploymentStatusValue } from "./types";

/**
 * Deployment status state-machine (guidelines §2).
 *
 * A deployment may be *created* at any status (a one-shot `tfo-cli deploy
 * --status success` is common). Once it exists, a status *update* must follow an
 * allowed transition. Rollback/retry edges are permitted (success→rolled_back,
 * failed→running, rolled_back→running) so real pipeline lifecycles are
 * representable. Pure + framework-free (throws DomainError, which is itself
 * framework-free), so it is fully unit-testable.
 */

const TRANSITIONS: Readonly<
  Record<DeploymentStatusValue, readonly DeploymentStatusValue[]>
> = {
  queued: ["running", "success", "failed", "rolled_back"],
  running: ["success", "failed", "rolled_back"],
  success: ["rolled_back"],
  failed: ["queued", "running", "success", "rolled_back"],
  rolled_back: ["running", "success"],
};

/** Statuses that represent a completed deployment outcome. */
export const TERMINAL_STATUSES: readonly DeploymentStatusValue[] = [
  "success",
  "failed",
  "rolled_back",
];

/** Statuses that count as a deploy *failure* for change-failure-rate (DORA). */
export const FAILURE_STATUSES: readonly DeploymentStatusValue[] = [
  "failed",
  "rolled_back",
];

export function isTerminal(status: DeploymentStatusValue): boolean {
  return TERMINAL_STATUSES.includes(status);
}

export function isFailure(status: DeploymentStatusValue): boolean {
  return FAILURE_STATUSES.includes(status);
}

/** True when `to` is a legal next status from `from` (same status is NOT a transition). */
export function canTransition(
  from: DeploymentStatusValue,
  to: DeploymentStatusValue,
): boolean {
  return TRANSITIONS[from].includes(to);
}

/**
 * Assert a transition is legal, or throw a DomainError (→ HTTP 400). The caller
 * treats an idempotent same-status replay as a no-op *before* calling this.
 */
export function assertTransition(
  from: DeploymentStatusValue,
  to: DeploymentStatusValue,
): void {
  if (!canTransition(from, to)) {
    throw new DomainError(
      `Illegal deployment status transition: ${from} -> ${to}`,
      "DEPLOYMENT_INVALID_TRANSITION",
      { from, to },
    );
  }
}
