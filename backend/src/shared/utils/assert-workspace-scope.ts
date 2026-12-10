import { ForbiddenException } from "@nestjs/common";
import { QueryBus } from "@nestjs/cqrs";
import { GetWorkspaceQuery } from "@/modules/iam/application/queries/GetWorkspace.query";

/**
 * Intra-tenant hardening for body-supplied `workspaceId`.
 *
 * When a create/update accepts a `workspaceId` from the request body, the caller
 * could otherwise attach the new resource to a workspace owned by ANOTHER
 * organization (the organization itself is always pinned from the JWT, so this
 * is an intra-tenant scoping defect, not a cross-tenant org IDOR).
 *
 * This guard blocks only the real threat: a workspace that EXISTS under a
 * DIFFERENT org. It is deliberately tolerant otherwise, to avoid changing
 * behaviour for existing callers:
 *   - absent `workspaceId` or `organizationId` -> no-op
 *   - a `workspaceId` that does not resolve to a workspace -> left to the
 *     downstream handler (no cross-tenant attach is possible with it anyway)
 *
 * Resolves the workspace via the IAM module's GetWorkspaceQuery on the global
 * CQRS QueryBus (no new module wiring required).
 */
export async function assertWorkspaceInOrg(
  queryBus: QueryBus,
  workspaceId: string | null | undefined,
  organizationId: string | null | undefined,
): Promise<void> {
  if (!workspaceId || !organizationId) return;

  let workspace: { organizationId?: string } | null = null;
  try {
    workspace = await queryBus.execute(new GetWorkspaceQuery(workspaceId));
  } catch {
    // Workspace not found / not resolvable — cannot be another tenant's
    // workspace; leave validation to the downstream handler.
    return;
  }

  if (
    workspace &&
    workspace.organizationId &&
    workspace.organizationId !== organizationId
  ) {
    throw new ForbiddenException(
      "workspaceId does not belong to your organization",
    );
  }
}
